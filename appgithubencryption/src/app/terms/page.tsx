import { ContentPage } from "@/components/ContentPage";
import { getPage } from "@/lib/settings";
export async function generateMetadata() { return { title: (await getPage("terms"))?.title ?? "terms" }; }
export default function Page() { return <ContentPage slug="terms" />; }
