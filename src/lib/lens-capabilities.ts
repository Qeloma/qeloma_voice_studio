// QelomaLens capabilities exposed to the Live model as callable tools.
// This is the bridge ChatterBots never had: the voice model can now DO things
// grounded in a real document, not just talk about them.
import { Type, FunctionDeclaration } from '@google/genai';

export type CapabilityId =
  | 'SUMMARIZE'
  | 'EXTRACT_FACTS'
  | 'VERDICT'
  | 'COMPARE'
  | 'NEXT_ACTIONS';

// Function declarations the model sees. Kept minimal + honest: every call
// operates on the currently-loaded document context in the host app.
export const lensTools: FunctionDeclaration[] = [
  {
    name: 'SUMMARIZE',
    description:
      "Summarize the user's currently loaded document. Use when the user asks what the document says, for the gist, or an overview.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        focus: {
          type: Type.STRING,
          description:
            "Optional angle to summarize for, e.g. 'obligations', 'risks', 'key dates'. Omit for a general summary.",
        },
      },
    },
  },
  {
    name: 'EXTRACT_FACTS',
    description:
      'Extract specific structured facts (parties, dates, amounts, terms) from the loaded document. Use when the user asks for a specific value or detail.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "What fact(s) to find, e.g. 'the termination notice period'.",
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'VERDICT',
    description:
      'Give a grounded yes/no or pass/fail judgement about the document against a stated criterion, with the evidence it relied on. Use for "does this meet X" / "is X allowed" questions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        criterion: {
          type: Type.STRING,
          description: "The criterion to judge against, e.g. 'is there a data-deletion clause'.",
        },
      },
      required: ['criterion'],
    },
  },
  {
    name: 'NEXT_ACTIONS',
    description:
      'Recommend the concrete next steps the user should take based on the document. Use when the user asks what to do next.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

// Human-facing labels for the on-screen "grounding" panel.
export const CAPABILITY_LABELS: Record<string, string> = {
  SUMMARIZE: 'Summarizing',
  EXTRACT_FACTS: 'Extracting facts',
  VERDICT: 'Reaching a verdict',
  COMPARE: 'Comparing',
  NEXT_ACTIONS: 'Finding next actions',
};
