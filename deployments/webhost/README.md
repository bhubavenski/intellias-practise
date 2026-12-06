# The webhost VM

The public site, https://library-community.space, runs on `webhost`: a Linux VM in Hyper-V on a Windows PC, which runs the kind cluster of [deployments/kube/](../kube/). This folder holds what creates the VM and the services on it. How a commit on `main` reaches the site is in [Deployment](../../README.md#deployment), in the root readme.

## Contents

- [How a request reaches the app](#how-a-request-reaches-the-app)
- [What the machine is made of](#what-the-machine-is-made-of)
- [Creating the machine](#creating-the-machine)
- [Setting up the app on a new VM](#setting-up-the-app-on-a-new-vm)
- [Running the machine](#running-the-machine)
- [Limitations](#limitations)

## How a request reaches the app

The VM opens no port to the internet. `cloudflared`, Cloudflare's tunnel client, keeps outgoing connections to Cloudflare, and Cloudflare sends the site's requests back through them:

```mermaid
flowchart LR
    Browser(["Browser"])
    subgraph Cloudflare
        Edge["library-community.space<br/>HTTPS, redirects"]
    end
    subgraph PC["Windows PC"]
        subgraph VM["webhost VM"]
            Tunnel["cloudflared<br/>tunnel webhost"]
            subgraph Kind["kind cluster"]
                Gateway["gateway<br/>port 31111"]
                Frontend["frontend"]
                Services["core-service, media-service,<br/>catalog-service"]
            end
        end
    end
    Browser -->|"https://library-community.space"| Edge
    Edge -->|"tunnel"| Tunnel
    Tunnel -->|"http://127.0.0.1:31111"| Gateway
    Gateway -->|"/api/..."| Services
    Gateway -->|"all other paths"| Frontend
```

Cloudflare answers on HTTPS with its own certificate. Its settings for the domain redirect `http://` to `https://`, with Always Use HTTPS, and `www.library-community.space` to the domain without `www`, with a redirect rule. The tunnel's rules in [cloudflared-config.yml](vm/cloudflared-config.yml) send the domain to the gateway and answer `404` for any other name.

Every request reaches the gateway from the address of a kind node, so the gateway takes the visitor's address from the `CF-Connecting-IP` header, which Cloudflare sets. Without it, the rate limits of sign-up and sign-in would count all visitors as one address.

## What the machine is made of

The machine has four layers, from the PC to the app:

- **Hyper-V on the Windows PC runs the VM.** The VM starts with Windows, before anyone signs in, and shuts down cleanly with it, so the site comes back on its own after a power cut or an update of Windows. [2-create-vm.ps1](scripts/2-create-vm.ps1) sets its size at the top: 4 cores, 12 GB of memory and a disk of up to 80 GB in `D:\HyperV\webhost`.
- **The VM has a network of its own.** It sits on the Hyper-V switch `webhost-nat`, at `192.168.100.10`, and reaches the internet through the PC, at `192.168.100.1`. Port rules on the switch, which Windows applies outside the VM, keep it from reaching the home network or any other private network. Inside the VM, ufw lets in only SSH from the PC.
- **cloud-init sets up Ubuntu at the VM's first start**, from [user-data.yaml](cloud-init/user-data.yaml): Docker, kind, kubectl, cloudflared, the GitHub CLI and Claude Code. The user `claude` signs in over SSH with a key, runs sudo without a password, and starts Claude Code in the mode that runs commands without asking first. The VM is the boundary that keeps those rights away from the PC.
- **The VM runs the app's cluster and the services around it.** These are the kind cluster, the GitHub Actions runner `webhost`, which deploys `main`, the tunnel, and two timers: the nightly backup and the weekly cleanup of Docker's build cache.

## Creating the machine

The PC needs Windows 11 Pro, for Hyper-V, and virtualization turned on in its firmware. To create the VM:

1. Run [1-prepare-host.ps1](scripts/1-prepare-host.ps1) in PowerShell as administrator. It installs QEMU, whose `qemu-img` converts Ubuntu's image to Hyper-V's format, turns Hyper-V on, lets you manage VMs without elevation, and keeps the PC from sleeping while it's plugged in. Then restart with **Update and restart**: a plain Restart postpones the installation of Hyper-V to the next restart.
2. In a terminal without elevation, create the SSH key of the VM and the `webhost` host for SSH:
   ```powershell
   ssh-keygen -t ed25519 -f "$HOME\.ssh\webhost_ed25519" -N '""' -C webhost
   Add-Content "$HOME\.ssh\config" "Host webhost`n  HostName 192.168.100.10`n  User claude`n  IdentityFile ~/.ssh/webhost_ed25519`n  IdentitiesOnly yes"
   ```
3. Run [2-create-vm.ps1](scripts/2-create-vm.ps1) in PowerShell as administrator. It downloads Ubuntu's cloud image and checks its checksum, writes the files of [cloud-init/](cloud-init/) with your public key to a small disk that cloud-init reads at the first start, creates the switch, the NAT and the VM, and starts it. Its transcript goes to `logs/` in this folder.
4. Wait until cloud-init has set the VM up, which takes a few minutes: `ssh webhost cloud-init status --wait`.

## Setting up the app on a new VM

On a new VM, these steps set up the app and the services around it. Each step can run again.

1. **Copy the repo to the VM.** The VM has no access to GitHub, so that Claude Code there can't reach your other repos, and the repo comes from your machine as a bundle:
   ```sh
   git bundle create intellias-practise.bundle main
   scp intellias-practise.bundle webhost:
   ssh webhost "git clone -b main intellias-practise.bundle intellias-practise"
   ```
   To bring the copy up to date later, bundle only the new commits (`git bundle create update.bundle main ^<the VM's commit>`), fetch the bundle into `origin/main` there, and merge it.
2. **Start the app**: `ssh webhost "intellias-practise/deployments/webhost/vm/bootstrap-cluster.sh"`. [bootstrap-cluster.sh](vm/bootstrap-cluster.sh) creates the secrets in `~/webhost-secrets`, outside the repo, then follows [Kubernetes](../../README.md#kubernetes) in the root readme: the cluster, metrics-server, the images, the manifests and the seeds.
3. **Turn on the timers**: `ssh webhost "sudo intellias-practise/deployments/webhost/vm/install-timers.sh"`.
4. **Install the GitHub Actions runner** with [install-runner.sh](vm/install-runner.sh), as root. It creates the user `runner`, who may use Docker and the cluster. Then register it with a token from a machine where `gh` is signed in:
   ```sh
   token=$(gh api -X POST repos/bhubavenski/intellias-practise/actions/runners/registration-token --jq .token)
   ssh webhost "sudo -u runner /opt/actions-runner/config.sh --unattended --url https://github.com/bhubavenski/intellias-practise --token $token --name webhost --labels webhost --replace && cd /opt/actions-runner && sudo ./svc.sh install runner && sudo ./svc.sh start"
   ```
5. **Connect the tunnel.** `cloudflared tunnel login` prints a link: open it, choose `library-community.space` and authorize. Then, in the VM:
   ```sh
   cloudflared tunnel create webhost
   cloudflared tunnel route dns webhost library-community.space
   ```
   Write the new tunnel's id into [cloudflared-config.yml](vm/cloudflared-config.yml), copy it to `/etc/cloudflared/config.yml` with the credentials file from `~/.cloudflared/`, and run `sudo cloudflared service install`. Then delete `~/.cloudflared/cert.pem`: it lets anyone who has it create tunnels and DNS records for the whole domain, and the running tunnel needs only its credentials file.
6. **Set up the domain in Cloudflare's dashboard**: turn on SSL/TLS → Edge Certificates → Always Use HTTPS, add a proxied `CNAME` record `www` → `library-community.space`, and a redirect rule from `www` to the domain.

## Running the machine

The usual tasks, all from the PC:

- **Signing in**: `ssh webhost` signs in as `claude`, who can run `kubectl`, `docker` and Claude Code.
- **Following a deploy**: the Deploy workflow's runs are in the repo's Actions tab, or `gh run watch` from the PC.
- **Reading the logs**: `kubectl logs deploy/core-service` (and likewise for the other services) shows the app's logs. `sudo journalctl -u cloudflared` shows the tunnel's, and `sudo journalctl -u actions.runner.bhubavenski-intellias-practise.webhost` the runner's.
- **After a restart of the VM**: the cluster comes back by itself in about a minute. Until the services are ready, the gateway answers `502`.
- **Backups**: [backup-app.sh](vm/backup-app.sh) runs every night at 03:30, and after the VM starts if it missed that time. It writes a dump of every PostgreSQL database and an archive of MinIO's files to `/srv/backups` on the VM, and keeps 14 days of them.
- **Restoring the data**: on a cluster whose databases are empty, before the seeds, load the dump with `gunzip -c /srv/backups/db-<date>.sql.gz | kubectl exec -i db -- psql -U postgres`, and unpack the archive into MinIO with `gunzip -c /srv/backups/storage-<date>.tar.gz | kubectl exec -i storage -- tar -C /data -xf -`.
- **Checkpoints**: Hyper-V keeps one checkpoint of the VM from the last state that worked. Take a new one before a risky change with `Checkpoint-VM -Name webhost -SnapshotName '<what it holds>'`, and remove the old one with `Remove-VMSnapshot`, since each checkpoint keeps the VM's later writes in a disk file of their own.

## Limitations

The setup has these limitations:

- **The site is down whenever the PC is off or offline.** That's accepted for a demo. A server of its own, or a VPS, would remove it, and no move is planned.
- **The backups are on the VM's own disk**, so a lost disk or a deleted VM takes them too. Copying them off the VM isn't set up yet, and no date is set for it.
- **Restoring a backup hasn't been tried yet.** The commands above are what the restore should be, until a test confirms them.
- **The databases, MinIO and Redis keep their data inside the kind nodes' containers.** Deleting the cluster deletes the data, so a cluster made again starts from the backups. Keeping the data in a folder of the VM, with kind's `extraMounts`, would change that, and it's not planned.
- **A deploy with every image new loads the VM heavily.** Copying five images into three nodes once made etcd, the cluster's store, time out. The deploy repeats a command that times out, up to three times.
- **The repo's copy in the VM doesn't update itself**, since the VM has no access to GitHub. The deploy doesn't need it: the runner checks out its own copy. Claude Code in the VM works on the copy as it was last brought over.
- **The tunnel's rules live in `/etc/cloudflared/config.yml` on the VM**, not in Cloudflare's dashboard, which shows the tunnel but can't edit them. The dashboard can take the tunnel over with Migrate, and nothing calls for that so far.
