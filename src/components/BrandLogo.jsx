import logo from "../assets/logo.png";
import logoDark from "../assets/logo-dark.png";

// Client 2026-12-08 logo (logo-wealthcrop-securities mock-up). Navy "Wealth" vanishes on the dark
// theme, so dark mode gets the same art with "Wealth" white and the tagline slate.
// ponytail: two <img>s toggled by the theme class; the hidden one is display:none, so read once.
export default function BrandLogo({ className = "", alt = "Wealthcrop" }) {
  return (
    <>
      <img src={logo} alt={alt} className={`${className} dark:hidden`} />
      <img src={logoDark} alt={alt} className={`${className} hidden dark:block`} />
    </>
  );
}
