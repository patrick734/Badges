import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WalletView } from "@/components/wallet-view";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { SITE } from "@/config/site";

export const metadata: Metadata = { title: `Wallet · ${SITE.brand.name}` };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^0x[0-9a-fA-F]{40}$/.test(id)) notFound();
  return (
    <div id="top">
      <Header />
      <main className="mx-auto max-w-[1000px] px-4 py-8 pb-16 sm:px-6">
        <WalletView account={id as `0x${string}`} />
      </main>
      <Footer />
    </div>
  );
}
