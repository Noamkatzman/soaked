import type { Metadata } from "next";
import DemoLoader from "./DemoLoader";

export const metadata: Metadata = { title: "משחק ניסיון | SOAKED" };

export default function DemoPage() {
  return <DemoLoader />;
}
