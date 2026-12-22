import ProfilePage from "./ProfilePage";
export default async function Page({ params }) { const { slug } = await params; return <ProfilePage slug={slug} />; }
