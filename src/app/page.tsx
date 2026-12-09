import { redirect } from "next/navigation";

// @next-codemod-ignore Cache Components adoption: redirecting throws NEXT_REDIRECT, which the
// instant-navigation validator can't tell apart from a real render error.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default function Home() {
  redirect("/dashboard");
}
