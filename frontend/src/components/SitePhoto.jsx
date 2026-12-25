// The two jobsite photographs behind page headers, in a smaller file on phones.
import sunset from "../assets/construction-sunset.webp";
import sunsetPhone from "../assets/construction-sunset-phone.webp";
import planning from "../assets/construction-planning.webp";
import planningPhone from "../assets/construction-planning-phone.webp";
import { useIsPhone } from "../hooks/useStill";

const PHOTOS = {
  sunset: { full: sunset, phone: sunsetPhone },
  planning: { full: planning, phone: planningPhone },
};

export default function SitePhoto({ photo, ...props }) {
  const phone = useIsPhone();
  return <img src={PHOTOS[photo][phone ? "phone" : "full"]} alt="" {...props} />;
}
