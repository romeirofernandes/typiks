import Navbar from "@/components/landing/Navbar";
import BackgroundGrid from "@/components/landing/BackgroundGrid";
import HeroSection from "@/components/landing/HeroSection";
import Footer from "@/components/landing/Footer";

export default function NewLanding() {
  return (
    <BackgroundGrid>
      <div className="flex min-h-svh flex-col overflow-x-clip font-mono lowercase text-foreground">
        <Navbar />
        <main className="z-10 flex-1">
          <HeroSection />
        </main>
        <Footer />
      </div>
    </BackgroundGrid>
  );
}
