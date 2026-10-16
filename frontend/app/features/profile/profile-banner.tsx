import { ProfileBannerActions } from './profile-banner-actions';
import { BANNER_SHAPE } from './profile-layout';

const BANNER = `relative overflow-hidden ${BANNER_SHAPE}`;

const SKY =
  'absolute inset-0 bg-[linear-gradient(90deg,#8cc8f2_0%,#9ad3fb_8%,#b5e1f9_13%,#c9e4f8_18%,#c0d9f0_26%,#b4cfe9_34%,#aec7e3_39%,#adbcd9_44%,#a7aac6_49%,#b994b5_58%,#ce86a7_67%,#e1829e_76%,#f1849f_85%,#fd8fa7_94%,#ff97ad_100%)]';
const BLUSH =
  'absolute inset-0 bg-[linear-gradient(90deg,rgb(255_240_250/0)_450px,rgb(255_240_250/0.7)_560px,rgb(255_196_216/0.75)_830px,rgb(255_196_216/0)_1050px)] [mask-image:linear-gradient(transparent_150px,#000_235px)]';
const HAZE =
  'absolute inset-0 bg-linear-to-b from-transparent from-5% via-white/35 via-60% to-white/72';
const WAVE =
  'absolute top-[30.8px] left-0 h-[420px] w-[720px] origin-top-left rotate-[22.26deg] bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.1)_150px,rgb(238_243_252/0.5)_350px,rgb(238_242_252/0.8)_520px),linear-gradient(#5aa9f1,#62aeef_60px,#6abcfe_100px,#7dc5fe_130px,#92d0ff_160px,#a5dcff_190px,#b8e0fb_230px)]';
const CREST =
  'absolute top-[0.8px] left-0 h-[30px] w-[620px] origin-bottom-left rotate-[22.26deg] bg-linear-to-b from-transparent to-[#b4e6ff]/60';
const STREAK =
  'absolute inset-0 bg-[radial-gradient(circle_at_1177px_-1032px,transparent_1383px,rgb(255_255_255/0.8)_1413px,rgb(255_255_255/0.3)_1440px,transparent_1500px)]';
const STREAK_LINES =
  'absolute inset-0 bg-[radial-gradient(circle_at_1177px_-1032px,transparent_1417px,rgb(255_255_255/0.45)_1418.5px,transparent_1420px,transparent_1428px,rgb(255_255_255/0.35)_1429.5px,transparent_1431px)] blur-[0.5px]';
const FAR_LINES =
  'absolute inset-0 bg-[radial-gradient(circle_at_1623px_-3980px,transparent_4133px,rgb(255_255_255/0.3)_4136px,transparent_4139px,transparent_4157px,rgb(255_255_255/0.35)_4161px,transparent_4165px,transparent_4197px,rgb(255_255_255/0.25)_4201px,transparent_4205px)] blur-[1.5px] [mask-image:linear-gradient(90deg,transparent_330px,#000_420px,#000_720px,transparent_900px)]';
const HILL =
  'absolute top-[226px] left-[120px] h-[60px] w-[360px] rounded-[50%] bg-[#e8f4ff] blur-[3px]';

/** A profile's cover: blue light sweeping into pink, with a handwritten caption. */
export function ProfileBanner({ caption }: { caption: string }) {
  return (
    <div className={BANNER}>
      <div aria-hidden="true">
        <div className={SKY} />
        <div className={HAZE} />
        <div className={BLUSH} />
        <div className={FAR_LINES} />
        <div className={CREST} />
        <div className={WAVE} />
        <div className={STREAK} />
        <div className={STREAK_LINES} />
        <div className={HILL} />
        <p className="absolute right-[56px] bottom-[34px] hidden w-min -rotate-[18deg] pl-[25px] -indent-[25px] font-profile-hand text-[30px] leading-[28px] text-black sm:block">
          {caption}
        </p>
      </div>
      <div className="absolute top-3 right-3 sm:top-5 sm:right-[21px]">
        <ProfileBannerActions />
      </div>
    </div>
  );
}
