import { useState } from "react";
import LatexEditor from "./Latexeditor";

export default function CodeContainer() {
  const [tex, setTex] = useState<string>("");

  return <LatexEditor value={tex} onChange={(v) => setTex(v ?? "")} />;
}
