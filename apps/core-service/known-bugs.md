# Known bugs

Bugs that are still to be fixed. Each one says what goes wrong, why, and how it can be fixed. Remove a bug from this file once it's fixed.

## On the public site, every visitor counts as one address in the sign-up and sign-in limits

**What goes wrong.** On https://library-community.space the rate limits of `/register` and `/signin` count all visitors together, as one address. 50 sign-ups in 15 minutes from anyone stop everyone's sign-ups, and 10 wrong passwords for a name, typed by anyone, keep that reader from signing in for 15 minutes.

**Why.** The limits take the client's address from `X-Forwarded-For`, which the gateway sets to the address it gets the request from. On the public site, requests come through the Cloudflare tunnel to `cloudflared` in the VM, then to the kind node's port, and the node passes them to the gateway from its own address (the gateway logs `10.244.3.1` for every request). The visitor's address reaches the gateway only in the `CF-Connecting-IP` header, which Cloudflare sets.

**How to fix it.** Have the gateway put `CF-Connecting-IP` into `X-Forwarded-For` when the header is there, and the address it gets the request from otherwise, for example with an nginx `map` on `$http_cf_connecting_ip`. That's safe as long as only Cloudflare can reach the gateway, which the tunnel ensures on the public site. In development a client could send the header itself and dodge the limits on its own machine, which doesn't matter there.
