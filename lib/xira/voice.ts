/**
 * XIRA Voice — Visual-Synchronized Buddy Narration Planner
 *
 * Generates structured narration cues synchronized with the active Smart Board
 * visual (diagram components, process stages, math graph axes/curves, worked
 * examples, and step summaries) for zero-cost Browser Web Speech API playback.
 * Never enables paid TTS (Sarvam remains disabled by default).
 */

import type {
  LabeledComponentSpecData,
  MathGraphSpecData,
  ProcessDiagramSpecData,
  ProgrammaticVisualSpec,
} from '../visualEngine/types';
import type { XiraNarrationCue, XiraVoiceNarrationPlan } from './types';

function estimateSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.round(words / 2.4));
}

export function buildVisualNarrationPlan(params: {
  conceptSlug: string;
  stepId: string;
  stepTitle: string;
  buddyDialogue: string;
  keyIdea?: string;
  workedExample?: { title?: string; description?: string };
  visualSpec?: ProgrammaticVisualSpec;
  language?: 'english' | 'tanglish' | 'tamil';
}): XiraVoiceNarrationPlan {
  const cues: XiraNarrationCue[] = [];
  const cleanDialogue = (params.buddyDialogue || '').trim();

  if (cleanDialogue) {
    cues.push({
      id: `${params.stepId}_intro`,
      phase: 'visual_intro',
      text: cleanDialogue,
      estimatedSeconds: estimateSeconds(cleanDialogue),
    });
  }

  const vis = params.visualSpec;
  if (vis) {
    switch (vis.kind) {
      case 'process_diagram': {
        const stages = (vis.data as ProcessDiagramSpecData).stages.slice(0, 4);
        stages.forEach((st, idx) => {
          const text = `Stage ${st.step}: ${st.title}. ${st.detail}`;
          cues.push({
            id: `${params.stepId}_stage_${idx}`,
            phase: 'stage_walkthrough',
            text,
            highlightTarget: `stage-${idx}`,
            estimatedSeconds: estimateSeconds(text),
          });
        });
        break;
      }
      case 'labeled_component': {
        const parts = (vis.data as LabeledComponentSpecData).parts.slice(0, 4);
        parts.forEach((p) => {
          const text = `Notice ${p.name} on the Smart Board: ${p.role}`;
          cues.push({
            id: `${params.stepId}_part_${p.id}`,
            phase: 'component_focus',
            text,
            highlightTarget: p.id,
            estimatedSeconds: estimateSeconds(text),
          });
        });
        break;
      }
      case 'math_graph': {
        const gData = vis.data as MathGraphSpecData;
        const eq = gData.equationLatex ? ` representing ${gData.equationLatex}` : '';
        const text = `Look at the graph of ${gData.yLabel} versus ${gData.xLabel}${eq}. ${vis.explanation}`;
        cues.push({
          id: `${params.stepId}_graph`,
          phase: 'graph_reading',
          text,
          highlightTarget: 'graph-curve',
          estimatedSeconds: estimateSeconds(text),
        });
        break;
      }
      case 'flowchart':
      case 'network_diagram':
      case 'data_structure':
      case 'layered_architecture':
      case 'decision_tree':
      case 'comparison':
      case 'timeline':
      case 'hierarchy':
      case 'step_transformation': {
        const text = `On the Smart Board, ${vis.title}: ${vis.explanation}`;
        cues.push({
          id: `${params.stepId}_visual_explain`,
          phase: 'visual_intro',
          text,
          highlightTarget: vis.kind,
          estimatedSeconds: estimateSeconds(text),
        });
        break;
      }
    }
  }

  if (params.workedExample?.description) {
    const exText = `For example, ${params.workedExample.title || params.stepTitle}: ${params.workedExample.description.slice(0, 180)}`;
    cues.push({
      id: `${params.stepId}_example`,
      phase: 'worked_example',
      text: exText,
      estimatedSeconds: estimateSeconds(exText),
    });
  }

  if (params.keyIdea) {
    const sumText = `Key takeaway: ${params.keyIdea}`;
    cues.push({
      id: `${params.stepId}_summary`,
      phase: 'step_summary',
      text: sumText,
      estimatedSeconds: estimateSeconds(sumText),
    });
  }

  const fullScript = cues.map((c) => c.text).join(' ').trim() || `Let us explore ${params.stepTitle}.`;
  return {
    conceptSlug: params.conceptSlug,
    stepId: params.stepId,
    language: params.language || 'english',
    engine: 'browser_web_speech',
    sarvamEnabled: false,
    fullScript,
    cues,
  };
}
