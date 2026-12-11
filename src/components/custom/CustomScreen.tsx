"use client";

import { useState } from "react";
import { CustomBuilder } from "@/components/custom/builder/CustomBuilder";
import { CustomGame } from "@/components/custom/CustomGame";
import { hasCustomGameParams, parseCustomGame } from "@/lib/custom/customLink";

/** The custom game page: the game in its link, or the builder when there's none (or it's broken). */
export function CustomScreen() {
  const [search] = useState(() => window.location.search);
  const [game] = useState(() => parseCustomGame(search));
  return game ? <CustomGame game={game} /> : <CustomBuilder broken={hasCustomGameParams(search)} />;
}
