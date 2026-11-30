import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { currentProfile } from "@/lib/server/auth";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const p = await currentProfile();
  return (
    <>
      <Header signedIn={!!p} />
      <main id="conteudo">{children}</main>
      <Footer />
    </>
  );
}
