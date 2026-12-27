import SpiralSimulator from "../../components/SpiralSimulator";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Simulator — The Knowledge Spiral Lab",
  description: "Run the SECI knowledge spiral with humans and AI agents. Tune shared context, feedback and hallucination risk, compare two runs from the same seed, in English or Japanese.",
  path: "/simulator",
});

export default function SimulatorPage() {
  return <SpiralSimulator />;
}
