import { ALL_RULES, RuleMatch } from './catalog-rules';

export interface ClassificationResult {
  reasons: RuleMatch[];
  actions: RuleMatch[];
  protocols: RuleMatch[];
  overallConfidence: number;
  requiresReview: boolean;
}

const CONFIDENCE_THRESHOLD = 0.6;

function matchText(text: string, rules: typeof ALL_RULES, catalogType: string): RuleMatch[] {
  if (!text) return [];
  const matches: RuleMatch[] = [];
  const seen = new Set<string>();
  for (const rule of rules) {
    if (rule.catalogType !== catalogType) continue;
    let matchCount = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(text)) matchCount++;
    }
    if (matchCount > 0) {
      const confidence = Math.min(0.4 + (matchCount / rule.patterns.length) * 0.6, 0.98);
      const key = `${rule.catalogType}:${rule.code}`;
      if (!seen.has(key) || confidence > (matches.find(m => `${m.catalogType}:${m.code}` === key)?.confidence ?? 0)) {
        seen.add(key);
        matches.push({
          catalogType: rule.catalogType as 'reason' | 'action' | 'protocol',
          code: rule.code,
          label: rule.label,
          confidence: Math.round(confidence * 100) / 100,
        });
      }
    }
  }
  return matches.sort((a, b) => b.confidence - a.confidence);
}

export function classifyRecords(originalReason: string, actionsRaw: string): ClassificationResult {
  const reasons = matchText(originalReason, ALL_RULES, 'reason');
  const actions = matchText(actionsRaw, ALL_RULES, 'action');
  const protocols = matchText(originalReason + ' ' + actionsRaw, ALL_RULES, 'protocol');

  const allConfidences = [...reasons, ...actions, ...protocols].map(m => m.confidence);
  const overallConfidence = allConfidences.length > 0
    ? allConfidences.reduce((a, b) => a + b, 0) / allConfidences.length
    : 0;

  return {
    reasons,
    actions,
    protocols,
    overallConfidence: Math.round(overallConfidence * 100) / 100,
    requiresReview: overallConfidence < CONFIDENCE_THRESHOLD || allConfidences.length === 0,
  };
}

export function classifySingleField(text: string, type: 'reason' | 'action' | 'protocol'): RuleMatch[] {
  return matchText(text, ALL_RULES, type);
}
