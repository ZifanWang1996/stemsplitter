import type { Metadata } from "next";
import { siteConfig, isPreviewDeployment, type Route } from "@/lib/site-config";
import { PageRenderer } from "@/components/PageRenderer";
import type { PageContent } from "@/lib/content";

const content: PageContent = {
  title: "Loop a Section of a Song Online | Stemsplitter",
  description: "Practice a tricky passage in your browser. Set A and B on a local file, repeat the section and slow it to 75% where supported. No upload or sign-in.",
  h1: "Loop a section of a song",
  heroText: "Open a recording, set the start and end points, then play the passage on repeat. Use a backing track to sing along or a vocal take to check a phrase. Your recording stays on this device.",
  ctas: [], sections: []
};
const path = "/practice-loop/";
const route: Route = {
  path,contentKey:"practice-loop",title:content.title!,description:content.description!,
  index:true,canonical:path,navLabel:"Practice loop",routeArchetype:"tool",coverageMode:"direct_screen",
};
export const metadata: Metadata = {
  title:content.title,description:content.description,
  robots:isPreviewDeployment()?{index:false,follow:false}:{index:true,follow:true},
};
export default function PracticeLoopPage(){
  return <PageRenderer config={siteConfig} route={route} content={content}/>;
}
