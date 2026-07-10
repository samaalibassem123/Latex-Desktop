import { useRef, useCallback } from "react";
import Editor, { type BeforeMount, type OnChange } from "@monaco-editor/react";
import type * as MonacoType from "monaco-editor";

/**
 * LaTeX-aware Monaco editor with organized, context-aware autocomplete.
 * Requires: npm install @monaco-editor/react monaco-editor
 */

// ---------------------------------------------------------------------------
// Data: LaTeX commands, grouped into clearly labeled sections below.
// Add new entries to whichever section they belong to.
// ---------------------------------------------------------------------------

type LatexKind = "command" | "environment" | "symbol" | "reference";

interface LatexEntry {
  label: string; // what the user sees / types to filter
  insertText: string; // snippet body ($1, $2, $0 tab-stops)
  detail: string; // short description shown inline
  kind: LatexKind;
}

// --- Document structure -----------------------------------------------------
const structureCommands: LatexEntry[] = [
  {
    label: "\\documentclass",
    insertText: "\\documentclass[${1:options}]{${2:article}}",
    detail: "Document class",
    kind: "command",
  },
  {
    label: "\\usepackage",
    insertText: "\\usepackage[${1:options}]{${2:package}}",
    detail: "Load a package",
    kind: "command",
  },
  {
    label: "\\begin",
    insertText: "\\begin{${1:environment}}\n\t$0\n\\end{${1:environment}}",
    detail: "Begin/end environment",
    kind: "command",
  },
  {
    label: "\\part",
    insertText: "\\part{${1:title}}",
    detail: "Part heading",
    kind: "command",
  },
  {
    label: "\\chapter",
    insertText: "\\chapter{${1:title}}",
    detail: "Chapter heading",
    kind: "command",
  },
  {
    label: "\\section",
    insertText: "\\section{${1:title}}",
    detail: "Section heading",
    kind: "command",
  },
  {
    label: "\\subsection",
    insertText: "\\subsection{${1:title}}",
    detail: "Subsection heading",
    kind: "command",
  },
  {
    label: "\\subsubsection",
    insertText: "\\subsubsection{${1:title}}",
    detail: "Subsubsection heading",
    kind: "command",
  },
  {
    label: "\\paragraph",
    insertText: "\\paragraph{${1:title}}",
    detail: "Paragraph heading",
    kind: "command",
  },
  {
    label: "\\tableofcontents",
    insertText: "\\tableofcontents",
    detail: "Insert table of contents",
    kind: "command",
  },
  {
    label: "\\maketitle",
    insertText: "\\maketitle",
    detail: "Render title/author/date",
    kind: "command",
  },
  {
    label: "\\title",
    insertText: "\\title{${1:title}}",
    detail: "Document title",
    kind: "command",
  },
  {
    label: "\\author",
    insertText: "\\author{${1:name}}",
    detail: "Document author",
    kind: "command",
  },
  {
    label: "\\date",
    insertText: "\\date{${1:date}}",
    detail: "Document date",
    kind: "command",
  },
];

// --- Math commands & symbols -------------------------------------------------
const mathCommands: LatexEntry[] = [
  {
    label: "\\frac",
    insertText: "\\frac{${1:num}}{${2:den}}",
    detail: "Fraction",
    kind: "command",
  },
  {
    label: "\\sqrt",
    insertText: "\\sqrt{${1:x}}",
    detail: "Square root",
    kind: "command",
  },
  {
    label: "\\sum",
    insertText: "\\sum_{${1:i=1}}^{${2:n}}",
    detail: "Summation",
    kind: "command",
  },
  {
    label: "\\prod",
    insertText: "\\prod_{${1:i=1}}^{${2:n}}",
    detail: "Product",
    kind: "command",
  },
  {
    label: "\\int",
    insertText: "\\int_{${1:a}}^{${2:b}}",
    detail: "Integral",
    kind: "command",
  },
  {
    label: "\\lim",
    insertText: "\\lim_{${1:x \\to \\infty}}",
    detail: "Limit",
    kind: "command",
  },
  {
    label: "\\binom",
    insertText: "\\binom{${1:n}}{${2:k}}",
    detail: "Binomial coefficient",
    kind: "command",
  },
  {
    label: "\\partial",
    insertText: "\\partial",
    detail: "Partial derivative symbol",
    kind: "symbol",
  },
  {
    label: "\\nabla",
    insertText: "\\nabla",
    detail: "Nabla / gradient",
    kind: "symbol",
  },
  {
    label: "\\infty",
    insertText: "\\infty",
    detail: "Infinity symbol",
    kind: "symbol",
  },
  { label: "\\pm", insertText: "\\pm", detail: "Plus-minus", kind: "symbol" },
  {
    label: "\\leq",
    insertText: "\\leq",
    detail: "Less than or equal",
    kind: "symbol",
  },
  {
    label: "\\geq",
    insertText: "\\geq",
    detail: "Greater than or equal",
    kind: "symbol",
  },
  { label: "\\neq", insertText: "\\neq", detail: "Not equal", kind: "symbol" },
  {
    label: "\\approx",
    insertText: "\\approx",
    detail: "Approximately equal",
    kind: "symbol",
  },
  {
    label: "\\cdot",
    insertText: "\\cdot",
    detail: "Multiplication dot",
    kind: "symbol",
  },
  {
    label: "\\times",
    insertText: "\\times",
    detail: "Multiplication cross",
    kind: "symbol",
  },
  {
    label: "\\in",
    insertText: "\\in",
    detail: "Set membership",
    kind: "symbol",
  },
  {
    label: "\\subset",
    insertText: "\\subset",
    detail: "Subset",
    kind: "symbol",
  },
  { label: "\\cup", insertText: "\\cup", detail: "Union", kind: "symbol" },
  {
    label: "\\cap",
    insertText: "\\cap",
    detail: "Intersection",
    kind: "symbol",
  },
];

// Greek letters — generated from a name list to avoid repetitive boilerplate.
const GREEK_LETTERS = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
  "theta",
  "iota",
  "kappa",
  "lambda",
  "mu",
  "nu",
  "xi",
  "pi",
  "rho",
  "sigma",
  "tau",
  "upsilon",
  "phi",
  "chi",
  "psi",
  "omega",
];

const greekCommands: LatexEntry[] = GREEK_LETTERS.map((name) => ({
  label: `\\${name}`,
  insertText: `\\${name}`,
  detail: "Greek letter",
  kind: "symbol",
}));

// --- Environments (only suggested right after \begin{ or \end{) -------------
const environments: LatexEntry[] = [
  {
    label: "equation",
    insertText: "equation",
    detail: "Numbered equation",
    kind: "environment",
  },
  {
    label: "align",
    insertText: "align",
    detail: "Aligned equations",
    kind: "environment",
  },
  {
    label: "itemize",
    insertText: "itemize",
    detail: "Bulleted list",
    kind: "environment",
  },
  {
    label: "enumerate",
    insertText: "enumerate",
    detail: "Numbered list",
    kind: "environment",
  },
  {
    label: "figure",
    insertText: "figure",
    detail: "Floating figure",
    kind: "environment",
  },
  {
    label: "table",
    insertText: "table",
    detail: "Floating table",
    kind: "environment",
  },
  {
    label: "tabular",
    insertText: "tabular",
    detail: "Table content",
    kind: "environment",
  },
  {
    label: "matrix",
    insertText: "matrix",
    detail: "Matrix (no delimiters)",
    kind: "environment",
  },
  {
    label: "pmatrix",
    insertText: "pmatrix",
    detail: "Matrix with ( )",
    kind: "environment",
  },
  {
    label: "bmatrix",
    insertText: "bmatrix",
    detail: "Matrix with [ ]",
    kind: "environment",
  },
  {
    label: "verbatim",
    insertText: "verbatim",
    detail: "Literal text block",
    kind: "environment",
  },
  {
    label: "quote",
    insertText: "quote",
    detail: "Block quote",
    kind: "environment",
  },
];

// --- Text formatting ----------------------------------------------------------
const formattingCommands: LatexEntry[] = [
  {
    label: "\\textbf",
    insertText: "\\textbf{${1:text}}",
    detail: "Bold text",
    kind: "command",
  },
  {
    label: "\\textit",
    insertText: "\\textit{${1:text}}",
    detail: "Italic text",
    kind: "command",
  },
  {
    label: "\\underline",
    insertText: "\\underline{${1:text}}",
    detail: "Underlined text",
    kind: "command",
  },
  {
    label: "\\emph",
    insertText: "\\emph{${1:text}}",
    detail: "Emphasized text",
    kind: "command",
  },
  {
    label: "\\texttt",
    insertText: "\\texttt{${1:text}}",
    detail: "Monospace text",
    kind: "command",
  },
  {
    label: "\\item",
    insertText: "\\item ",
    detail: "List item",
    kind: "command",
  },
];

// --- Cross-references & citations --------------------------------------------
const referenceCommands: LatexEntry[] = [
  {
    label: "\\label",
    insertText: "\\label{${1:key}}",
    detail: "Cross-reference label",
    kind: "reference",
  },
  {
    label: "\\ref",
    insertText: "\\ref{${1:key}}",
    detail: "Reference",
    kind: "reference",
  },
  {
    label: "\\eqref",
    insertText: "\\eqref{${1:key}}",
    detail: "Equation reference",
    kind: "reference",
  },
  {
    label: "\\cite",
    insertText: "\\cite{${1:key}}",
    detail: "Citation",
    kind: "reference",
  },
  {
    label: "\\footnote",
    insertText: "\\footnote{${1:text}}",
    detail: "Footnote",
    kind: "reference",
  },
];

// Everything that fires on "\" — environments are handled separately below
// since they're only relevant right after \begin{ or \end{.
const allCommands: LatexEntry[] = [
  ...structureCommands,
  ...mathCommands,
  ...greekCommands,
  ...formattingCommands,
  ...referenceCommands,
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Map our categories to Monaco's icon set so the suggestion list visually
// distinguishes commands / environments / symbols / references.
function kindToMonacoKind(
  monaco: typeof MonacoType,
  kind: LatexKind,
): MonacoType.languages.CompletionItemKind {
  switch (kind) {
    case "environment":
      return monaco.languages.CompletionItemKind.Class;
    case "symbol":
      return monaco.languages.CompletionItemKind.Constant;
    case "reference":
      return monaco.languages.CompletionItemKind.Reference;
    case "command":
    default:
      return monaco.languages.CompletionItemKind.Snippet;
  }
}

function toCompletionItem(
  monaco: typeof MonacoType,
  entry: LatexEntry,
  range: MonacoType.IRange,
): MonacoType.languages.CompletionItem {
  return {
    label: entry.label,
    kind: kindToMonacoKind(monaco, entry.kind),
    insertText: entry.insertText,
    insertTextRules:
      monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
    detail: entry.detail,
    range,
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface LatexEditorProps {
  value?: string;
  defaultValue?: string;
  onChange?: OnChange;
  height?: string | number;
}

export default function LatexEditor({
  value,
  defaultValue = "\\documentclass{article}\n\\begin{document}\n\n\\end{document}\n",
  onChange,
  height = "70vh",
}: LatexEditorProps) {
  const disposablesRef = useRef<MonacoType.IDisposable[]>([]);

  const handleBeforeMount: BeforeMount = useCallback((monaco) => {
    if (monaco.languages.getLanguages().some((l) => l.id === "latex")) return;

    monaco.languages.register({ id: "latex", extensions: [".tex"] });

    monaco.languages.setMonarchTokensProvider("latex", {
      tokenizer: {
        root: [
          [/%.*$/, "comment"],
          [/\\[a-zA-Z]+/, "keyword"],
          [/[{}]/, "delimiter.curly"],
          [/\[|\]/, "delimiter.square"],
          [/\$\$?/, "string"],
          [/\\\\/, "keyword"],
        ],
      },
    });

    monaco.languages.setLanguageConfiguration("latex", {
      comments: { lineComment: "%" },
      brackets: [
        ["{", "}"],
        ["[", "]"],
        ["(", ")"],
      ],
      autoClosingPairs: [
        { open: "{", close: "}" },
        { open: "[", close: "]" },
        { open: "$", close: "$" },
      ],
    });

    const provider = monaco.languages.registerCompletionItemProvider("latex", {
      triggerCharacters: ["\\", "{"],
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range: MonacoType.IRange = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };

        // Look at the text just before the cursor to decide context.
        const textBeforeCursor = model.getValueInRange({
          startLineNumber: position.lineNumber,
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        });

        // Inside \begin{...} or \end{...} -> suggest environment names only
        const isInsideBeginEnd = /\\(begin|end)\{[a-zA-Z]*$/.test(
          textBeforeCursor,
        );

        const source = isInsideBeginEnd ? environments : allCommands;
        const suggestions = source.map((entry) =>
          toCompletionItem(monaco, entry, range),
        );

        return { suggestions };
      },
    });

    disposablesRef.current.push(provider);
  }, []);

  return (
    <Editor
      className="min-h-dvh w-full"
      theme="vs-dark"
      defaultLanguage="latex"
      defaultValue={defaultValue}
      value={value}
      onChange={onChange}
      beforeMount={handleBeforeMount}
      options={{
        minimap: { enabled: false },
        fontSize: 14,
        wordWrap: "on",
        quickSuggestions: { other: true, comments: false, strings: true },
        suggestOnTriggerCharacters: true,
      }}
    />
  );
}
