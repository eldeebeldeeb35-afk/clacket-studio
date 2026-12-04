import { Faq, HeroSlate, HowToBook, LocationsPreview, TodayInStudio, WhoAreYou } from "@/components/home";

export default function Home() {
  return (
    <>
      <HeroSlate />
      <WhoAreYou />
      <TodayInStudio />
      <LocationsPreview />
      <HowToBook />
      <Faq />
    </>
  );
}
