import type { Metadata } from "next";
import Game from "../../components/game";

export const metadata: Metadata = { title: "Play" };

export default async function GamePage({ params }: { params: Promise<{ day: string }> }) {
  const { day } = await params;
  return <Game requestedDay={day} />;
}
