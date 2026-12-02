import { ContentPage } from "@/components/ContentPage";
import { getPage } from "@/lib/settings";
export async function generateMetadata() { return { title: (await getPage("security"))?.title ?? "security" }; }
export default function Page() { return <ContentPage slug="security" />; }
