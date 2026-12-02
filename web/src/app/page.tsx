import { Contracts } from "@/components/contracts";
import { CreateBadge } from "@/components/create-badge";
import { Footer } from "@/components/footer";
import { Gallery } from "@/components/gallery";
import { Header } from "@/components/header";
import { Mine } from "@/components/mine";

export default function Home() {
  return (
    <div id="top">
      <Header />
      <main className="mx-auto max-w-[1240px] space-y-4 px-4 pb-16 sm:px-6">
        <div className="py-8 sm:py-12">
          <span className="label !text-sea">Soulbound badges on Elysium mainnet</span>
          <h1 className="mt-3 max-w-[900px] text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-[48px]">
            Recognise your people. <span className="text-gold">Badges that stay put.</span>
          </h1>
          <p className="mt-4 max-w-[700px] text-[15px] leading-relaxed text-soft">
            Create a badge for your holders, early users, contributors or event guests. Hand it out yourself, let anyone claim it, or let only holders of a token claim it. Badges
            can&apos;t be sold or transferred, so a badge in a wallet means that wallet earned it.
          </p>
        </div>
        <CreateBadge />
        <Gallery />
        <Mine />
        <Contracts />
      </main>
      <Footer />
    </div>
  );
}
