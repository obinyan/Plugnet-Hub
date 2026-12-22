import ListingPage from "./ListingPage";
export default async function Page({ params }) { const { id } = await params; return <ListingPage id={id} />; }
