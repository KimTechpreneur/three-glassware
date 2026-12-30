import { Footer } from "@/components/footer.tsx";
import { Nav } from "@/components/nav.tsx";
import { Button } from "@/components/ui/button.tsx";
import { to } from "@/lib/base.ts";

export const Missing = () => (
  <>
    <Nav />
    <main id="page" className="page flex min-h-svh flex-col justify-center">
      <h1 className="text-display font-semibold">This shelf is empty.</h1>
      <p className="mt-6 text-lead text-soft">The page moved or never existed.</p>
      <Button asChild className="mt-10 w-fit"><a href={to("items/")}>See all items</a></Button>
    </main>
    <Footer />
  </>
);
