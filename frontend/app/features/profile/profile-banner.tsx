/** The cover across the top of a profile page. */
export function ProfileBanner() {
  return (
    <div aria-hidden="true" className="relative h-40 overflow-hidden bg-white sm:h-52 lg:h-[268px]">
      <div className="absolute inset-0 bg-radial-[at_12%_0%] from-gold-300/70 to-transparent to-60%" />
      <div className="absolute inset-0 bg-radial-[at_88%_100%] from-gold-400/35 to-transparent to-55%" />
    </div>
  );
}
