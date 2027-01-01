/**
 * Intent classification system for the Financial Advisor
 * Maps user questions to specific intent categories for targeted responses
 */

export type AdvisorIntent = 
  | 'MISSING_COSTS'
  | 'EDUCATION_AFFORDABILITY'
  | 'EMI_EXPLANATION'
  | 'EMI_REDUCTION'
  | 'INTEREST_ANALYSIS'
  | 'LOAN_REPAYMENT'
  | 'STUDENT_CONTRIBUTION'
  | 'SCHOLARSHIP_GUIDANCE'
  | 'UNIVERSITY_COMPARISON'
  | 'FINANCIAL_RISK'
  | 'TAX_BENEFITS'
  | 'LOAN_INSURANCE'
  | 'GENERAL_FINANCIAL_SUMMARY'
  | 'UNKNOWN';

export interface IntentResult {
  intent: AdvisorIntent;
  confidence: number;
  matchedKeywords: string[];
}

/**
 * Context from previous conversation turns for follow-up resolution
 */
export interface ConversationContext {
  /** The intent of the most recent user question */
  previousIntent: AdvisorIntent | null;
  /** The content of the most recent user question */
  previousQuestion: string | null;
  /** The intent of the most recent assistant response (usually matches previousIntent) */
  previousResponseIntent: AdvisorIntent | null;
}

/**
 * Keywords and patterns for each intent category
 */
const INTENT_PATTERNS: Record<AdvisorIntent, { keywords: string[]; patterns: RegExp[] }> = {
  MISSING_COSTS: {
    keywords: ['missing', 'miss', 'forgot', 'overlook', 'additional cost', 'hidden cost', 'other cost', 'what else'],
    patterns: [
      /what (cost|expense|fee)s? (am i|do i) (miss|missing|overlook)/i,
      /what (else|other) (cost|expense|fee)s?/i,
      /(miss|missing|forgot).*(cost|expense|fee)/i,
    ],
  },
  EDUCATION_AFFORDABILITY: {
    keywords: ['afford', 'affordable', 'can i afford', 'budget', 'total cost', 'total expense', 'can i pay'],
    patterns: [
      /can i afford/i,
      /(is|will it be) affordable/i,
      /(total|overall) (cost|expense)/i,
      /(budget|affordability)/i,
    ],
  },
  EMI_EXPLANATION: {
    keywords: ['emi', 'monthly payment', 'monthly installment', 'installment', 'repayment amount'],
    patterns: [
      /(what|how much) (is|will be) (my|the) emi/i,
      /(explain|explain) (emi|monthly payment)/i,
      /monthly (payment|installment|repayment)/i,
    ],
  },
  EMI_REDUCTION: {
    keywords: ['reduce emi', 'lower emi', 'lower monthly', 'reduce monthly', 'reduce payment', 'reduce installment', 'lower payment', 'reduce my emi', 'lower my emi'],
    patterns: [
      /(reduce|lower|decrease)\s+(my\s+)?(emi|monthly|payment|installment)/i,
      /how (to|can i) (reduce|lower) (emi|payment)/i,
      /(emi|payment) (too high|too much)/i,
    ],
  },
  INTEREST_ANALYSIS: {
    keywords: ['interest', 'total interest', 'interest cost', 'interest burden', 'interest amount', 'interest rate impact'],
    patterns: [
      /(how much|what) (interest|total interest)/i,
      /interest (cost|burden|amount)/i,
      /(interest rate|rate).*(affect|impact)/i,
    ],
  },
  LOAN_REPAYMENT: {
    keywords: ['repay', 'repayment', 'pay back', 'pay off', 'loan term', 'tenure', 'pay off loan'],
    patterns: [
      /(how|when) (to|will i) (repay|pay back|pay off)/i,
      /(loan|repayment) (term|tenure|period)/i,
      /pay (off|back) (loan|debt)/i,
    ],
  },
  STUDENT_CONTRIBUTION: {
    keywords: ['contribution', 'down payment', 'self fund', 'own money', 'parent contribution', 'family contribution', 'own contribution'],
    patterns: [
      /(my|student) contribution/i,
      /(down payment|self.?fund|own money)/i,
      /(parent|family) contribution/i,
      /how much (should i|to) (contribute|put in|pay)/i,
    ],
  },
  SCHOLARSHIP_GUIDANCE: {
    keywords: ['scholarship', 'grant', 'financial aid', 'funding', 'bursary', 'fellowship', 'waiver'],
    patterns: [
      /scholarship/i,
      /(grant|financial aid|funding)/i,
      /(waiver|bursary|fellowship)/i,
      /(how|where) (to|can i) (get|find|apply) (scholarship|grant|aid)/i,
    ],
  },
  UNIVERSITY_COMPARISON: {
    keywords: ['compare', 'comparison', 'which university', 'which college', 'which is cheaper', 'which one is cheaper', 'better option', 'best option', 'difference', 'versus', 'vs'],
    patterns: [
      /(compare|comparison)/i,
      /which (university|college|option) (is better|cheaper|better)/i,
      /which one is (cheaper|better)/i,
      /(difference|versus|vs)\.?\s*(between|in)/i,
      /(which|what) (is better|should i choose)/i,
    ],
  },
  FINANCIAL_RISK: {
    keywords: ['risk', 'risky', 'danger', 'dangerous', 'financial risk', 'default', 'default risk', 'worst case', 'what if'],
    patterns: [
      /^(what|how much|how high|how big)\b.*\b(risk|risky)\b/i,
      /what (is|are) the risk/i,
      /how (risky|much risk)/i,
      /(what if|worst case)/i,
      /(default|fail to pay)/i,
      /financial risk/i,
    ],
  },
  TAX_BENEFITS: {
    keywords: ['tax', 'tax benefit', 'tax deduction', '80e', 'section 80e', 'tax deduction', 'tax saving', 'tax benefit', 'tax exemption'],
    patterns: [
      /tax (benefit|deduction|saving)/i,
      /section 80e|80e/i,
      /tax (exemption|benefit)/i,
    ],
  },
  LOAN_INSURANCE: {
    keywords: ['insurance', 'loan insurance', 'loan protection', 'credit insurance', 'mortgage insurance', 'cover', 'protection'],
    patterns: [
      /loan insurance/i,
      /(credit|loan) insurance/i,
      /(mortgage|loan) (protection|insurance)/i,
      /(should|need) (i|to) (get|buy) insurance/i,
    ],
  },
  GENERAL_FINANCIAL_SUMMARY: {
    keywords: ['summary', 'overview', 'overview', 'financial summary', 'complete picture', 'full picture', 'all costs', 'total picture'],
    patterns: [
      /(summary|overview|full picture)/i,
      /(complete|total|entire) (picture|overview)/i,
      /(all|everything) (cost|expense)/i,
    ],
  },
  UNKNOWN: {
    keywords: [],
    patterns: [],
  },
};

/**
 * Classifies a user question into an intent category
 */
export function classifyIntent(question: string): IntentResult {
  return classifyIntentWithContext(question, null);
}

/**
 * Intent categories that commonly appear in follow-up questions
 * These are intents where a short follow-up like "how to reduce it?" makes sense
 */
const FOLLOWUP_SENSITIVE_INTENTS: AdvisorIntent[] = [
  'EMI_EXPLANATION',
  'EMI_REDUCTION',
  'INTEREST_ANALYSIS',
  'LOAN_REPAYMENT',
  'UNIVERSITY_COMPARISON',
  'EDUCATION_AFFORDABILITY',
  'STUDENT_CONTRIBUTION',
  'FINANCIAL_RISK',
];

/**
 * Mapping from previous intent to likely follow-up intent for ambiguous questions
 * e.g., if previous was EMI_EXPLANATION and user asks "how to reduce it?", they want EMI_REDUCTION
 */
const FOLLOWUP_INTENT_MAP: Record<AdvisorIntent, AdvisorIntent[]> = {
  EMI_EXPLANATION: ['EMI_REDUCTION', 'INTEREST_ANALYSIS', 'LOAN_REPAYMENT'],
  EMI_REDUCTION: ['EMI_EXPLANATION', 'INTEREST_ANALYSIS', 'LOAN_REPAYMENT'],
  INTEREST_ANALYSIS: ['EMI_REDUCTION', 'LOAN_REPAYMENT', 'FINANCIAL_RISK'],
  LOAN_REPAYMENT: ['EMI_REDUCTION', 'INTEREST_ANALYSIS', 'FINANCIAL_RISK'],
  UNIVERSITY_COMPARISON: ['EDUCATION_AFFORDABILITY', 'STUDENT_CONTRIBUTION', 'FINANCIAL_RISK'],
  EDUCATION_AFFORDABILITY: ['STUDENT_CONTRIBUTION', 'EMI_EXPLANATION', 'SCHOLARSHIP_GUIDANCE'],
  STUDENT_CONTRIBUTION: ['EDUCATION_AFFORDABILITY', 'EMI_EXPLANATION', 'SCHOLARSHIP_GUIDANCE'],
  FINANCIAL_RISK: ['EMI_REDUCTION', 'LOAN_REPAYMENT', 'LOAN_INSURANCE'],
  MISSING_COSTS: ['EDUCATION_AFFORDABILITY', 'STUDENT_CONTRIBUTION'],
  SCHOLARSHIP_GUIDANCE: ['EDUCATION_AFFORDABILITY', 'STUDENT_CONTRIBUTION'],
  TAX_BENEFITS: ['FINANCIAL_RISK', 'LOAN_INSURANCE'],
  LOAN_INSURANCE: ['FINANCIAL_RISK', 'LOAN_REPAYMENT'],
  GENERAL_FINANCIAL_SUMMARY: ['FINANCIAL_RISK', 'EDUCATION_AFFORDABILITY'],
  UNKNOWN: [],
};

/**
 * Keywords that strongly indicate a specific intent regardless of context
 * These override context when present - use specific phrases, not generic terms
 */
const STRONG_INTENT_KEYWORDS: Record<AdvisorIntent, string[]> = {
  MISSING_COSTS: ['what costs am i missing', 'what else', 'hidden cost', 'forgot'],
  EDUCATION_AFFORDABILITY: ['can i afford', 'is it affordable', 'total cost of'],
  EMI_EXPLANATION: ['what is my emi', 'what will be my emi', 'emi amount', 'how much is my emi', 'explain my emi'],
  EMI_REDUCTION: ['reduce emi', 'lower emi', 'reduce my emi', 'lower my emi', 'reduce monthly payment', 'lower monthly payment'],
  INTEREST_ANALYSIS: ['total interest', 'interest cost', 'interest burden', 'how much interest'],
  LOAN_REPAYMENT: ['how to repay', 'pay back loan', 'pay off loan', 'loan term', 'loan tenure'],
  STUDENT_CONTRIBUTION: ['my contribution', 'student contribution', 'down payment', 'self fund'],
  SCHOLARSHIP_GUIDANCE: ['scholarship', 'grant', 'financial aid', 'funding', 'bursary'],
  UNIVERSITY_COMPARISON: ['compare', 'which university', 'which college', 'which is cheaper', 'which one is cheaper', 'which one is cheapest', 'versus', 'vs'],
  FINANCIAL_RISK: ['financial risk', 'what if i cannot', 'what if i default', 'worst case'],
  TAX_BENEFITS: ['tax benefit', 'tax deduction', '80e', 'section 80e'],
  LOAN_INSURANCE: ['loan insurance', 'loan protection', 'credit insurance'],
  GENERAL_FINANCIAL_SUMMARY: ['financial summary', 'complete picture', 'full picture', 'overview of'],
  UNKNOWN: [],
};

/**
 * Classifies a user question into an intent category with conversation context
 * Uses previous intent to resolve ambiguous follow-up questions
 */
export function classifyIntentWithContext(
  question: string,
  context: ConversationContext | null
): IntentResult {
  const lowerQuestion = question.toLowerCase().trim();
  
  // First, classify without context
  let bestMatch: IntentResult = { intent: 'UNKNOWN', confidence: 0, matchedKeywords: [] };
  
  for (const [intent, { keywords, patterns }] of Object.entries(INTENT_PATTERNS)) {
    if (intent === 'UNKNOWN') continue;
    
    let matchCount = 0;
    const matchedKeywords: string[] = [];
    
    // Check keyword matches
    for (const keyword of keywords) {
      if (lowerQuestion.includes(keyword.toLowerCase())) {
        matchCount++;
        matchedKeywords.push(keyword);
      }
    }
    
    // Check pattern matches
    for (const pattern of patterns) {
      if (pattern.test(lowerQuestion)) {
        matchCount += 2; // Patterns weighted higher
        const match = lowerQuestion.match(pattern);
        if (match) matchedKeywords.push(match[0]);
      }
    }
    
    // Calculate confidence based on matches
    const confidence = Math.min(matchCount * 0.3, 1.0);
    
    if (confidence > bestMatch.confidence) {
      bestMatch = { intent: intent as AdvisorIntent, confidence, matchedKeywords };
    }
  }
  
  // If no context provided, return the basic classification
  if (!context || !context.previousIntent) {
    return bestMatch;
  }
  
  // Check for strong intent signals that should override context
  for (const [intent, strongKeywords] of Object.entries(STRONG_INTENT_KEYWORDS)) {
    for (const keyword of strongKeywords) {
      if (lowerQuestion.includes(keyword.toLowerCase())) {
        // Strong signal found - return this intent with high confidence
        return { intent: intent as AdvisorIntent, confidence: 0.9, matchedKeywords: [keyword] };
      }
    }
  }
  
  // Check if this is a short/ambiguous follow-up question
  const isShortQuestion = lowerQuestion.length < 50;
  const hasQuestionWords = /^(how|what|which|can|could|should|do|does|is|will|when|where|why)\b/i.test(lowerQuestion);
  const isAmbiguousFollowup = isShortQuestion && hasQuestionWords && bestMatch.confidence < 0.5;
  
  // Detect truly generic follow-ups that should continue the same topic
  // e.g., "what about it?", "how about it?", "what else?", "and?"
  const isGenericFollowup = /^(what about it|how about it|what else|and\??|then what|continue)\b/i.test(lowerQuestion);
  
  // If the question is clearly a new topic (high confidence), use it
  if (bestMatch.confidence >= 0.6) {
    return bestMatch;
  }
  
  // If it's an ambiguous follow-up and previous intent is followup-sensitive, use context
  if ((isAmbiguousFollowup || isGenericFollowup) && FOLLOWUP_SENSITIVE_INTENTS.includes(context.previousIntent)) {
    const likelyFollowups = FOLLOWUP_INTENT_MAP[context.previousIntent] || [];
    
    // For truly generic follow-ups, continue the same topic
    if (isGenericFollowup) {
      return {
        intent: context.previousIntent,
        confidence: 0.5,
        matchedKeywords: [`context:${context.previousIntent}`]
      };
    }
    
    // Check if the ambiguous question matches any likely follow-up intent
    for (const followupIntent of likelyFollowups) {
      const followupPatterns = INTENT_PATTERNS[followupIntent];
      let followupMatchCount = 0;
      
      for (const keyword of followupPatterns.keywords) {
        if (lowerQuestion.includes(keyword.toLowerCase())) {
          followupMatchCount++;
        }
      }
      for (const pattern of followupPatterns.patterns) {
        if (pattern.test(lowerQuestion)) {
          followupMatchCount += 2;
        }
      }
      
      // Special case: "reduce risk" after FINANCIAL_RISK should map to EMI_REDUCTION
      if (context.previousIntent === 'FINANCIAL_RISK' && followupIntent === 'EMI_REDUCTION') {
        if (/reduce\s+(risk|it)\b/i.test(lowerQuestion)) {
          followupMatchCount += 2;
        }
      }
      
      if (followupMatchCount > 0) {
        return { 
          intent: followupIntent, 
          confidence: Math.min(0.4 + followupMatchCount * 0.15, 0.8), 
          matchedKeywords: [`context:${context.previousIntent}`] 
        };
      }
    }
    
    // If the question is very generic (e.g., "how?", "what about it?"), 
    // default to the previous intent's most likely follow-up
    const firstLikelyFollowup = likelyFollowups[0];
    if (firstLikelyFollowup && lowerQuestion.length < 30) {
      return {
        intent: firstLikelyFollowup,
        confidence: 0.35,
        matchedKeywords: [`context:${context.previousIntent}`]
      };
    }
  }
  
  // If previous intent was GENERAL_FINANCIAL_SUMMARY and user asks a specific question,
  // don't force the summary intent
  if (context.previousIntent === 'GENERAL_FINANCIAL_SUMMARY' && bestMatch.confidence > 0) {
    return bestMatch;
  }
  
  return bestMatch;
}

/**
 * Extracts conversation context from message history
 * Returns the most recent user question's intent and the assistant's response intent
 */
export function extractConversationContext(messages: ReadonlyArray<{ role: string; content: string }>): ConversationContext {
  let previousIntent: AdvisorIntent | null = null;
  let previousQuestion: string | null = null;
  let previousResponseIntent: AdvisorIntent | null = null;
  
  // Iterate backwards to find the most recent user question and assistant response
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (!msg) continue;
    
    if (msg.role === 'user' && !previousQuestion) {
      previousQuestion = msg.content;
      const result = classifyIntent(msg.content);
      previousIntent = result.intent;
    } else if (msg.role === 'assistant' && !previousResponseIntent) {
      // Infer intent from assistant response content
      previousResponseIntent = inferIntentFromResponse(msg.content);
    }
    
    if (previousQuestion && previousResponseIntent) break;
  }
  
  return { previousIntent, previousQuestion, previousResponseIntent };
}

/**
 * Infers the intent from an assistant response by checking for characteristic phrases
 */
export function inferIntentFromResponse(response: string): AdvisorIntent {
  const lower = response.toLowerCase();
  
  if (lower.includes('emi breakdown') || lower.includes('monthly emi') || lower.includes('how emi is calculated')) {
    return 'EMI_EXPLANATION';
  }
  if (lower.includes('strategies to reduce your emi') || lower.includes('reduce your emi')) {
    return 'EMI_REDUCTION';
  }
  if (lower.includes('interest cost analysis') || lower.includes('total interest payable')) {
    return 'INTEREST_ANALYSIS';
  }
  if (lower.includes('loan repayment details') || lower.includes('repayment schedule')) {
    return 'LOAN_REPAYMENT';
  }
  if (lower.includes('university comparison') || lower.includes('most affordable') || lower.includes('most expensive')) {
    return 'UNIVERSITY_COMPARISON';
  }
  if (lower.includes('education affordability analysis') || lower.includes('loan required')) {
    return 'EDUCATION_AFFORDABILITY';
  }
  if (lower.includes('student contribution analysis') || lower.includes('your contribution')) {
    return 'STUDENT_CONTRIBUTION';
  }
  if (lower.includes('scholarship') && lower.includes('financial aid guidance')) {
    return 'SCHOLARSHIP_GUIDANCE';
  }
  if (lower.includes('financial risk assessment') || lower.includes('high interest rate concern') || lower.includes('long loan tenure warning')) {
    return 'FINANCIAL_RISK';
  }
  if (lower.includes('tax benefit') || lower.includes('section 80e')) {
    return 'TAX_BENEFITS';
  }
  if (lower.includes('loan insurance') || lower.includes('loan insurance consideration')) {
    return 'LOAN_INSURANCE';
  }
  if (lower.includes('affordability') || lower.includes('emi burden') || lower.includes('interest burden') || lower.includes('loan ratio') || lower.includes('comparison') || lower.includes('risk warnings') || lower.includes('recommendations')) {
    return 'GENERAL_FINANCIAL_SUMMARY';
  }
  if (lower.includes('missing cost') || lower.includes('categories with')) {
    return 'MISSING_COSTS';
  }
  
  return 'UNKNOWN';
}

/**
 * Gets suggested questions for a given intent
 */
export function getSuggestedQuestions(intent: AdvisorIntent): string[] {
  const suggestions: Record<AdvisorIntent, string[]> = {
    MISSING_COSTS: [
      'What costs am I missing?',
      'What other expenses should I consider?',
      'Are there any hidden costs I should know about?',
    ],
    EDUCATION_AFFORDABILITY: [
      'Can I afford this education?',
      'Is this course within my budget?',
      'What is the total cost of this education?',
    ],
    EMI_EXPLANATION: [
      'What will my EMI be?',
      'How is EMI calculated?',
      'What is my monthly payment?',
    ],
    EMI_REDUCTION: [
      'How can I reduce my EMI?',
      'How to lower my monthly payment?',
      'Can I lower my monthly installment?',
    ],
    INTEREST_ANALYSIS: [
      'How much interest will I pay?',
      'What is the total interest cost?',
      'How does interest rate affect my loan?',
    ],
    LOAN_REPAYMENT: [
      'How do I repay my loan?',
      'What is the loan tenure?',
      'Can I prepay my loan?',
    ],
    STUDENT_CONTRIBUTION: [
      'How much should I contribute?',
      'What is a good student contribution?',
      'How much should I save?',
    ],
    SCHOLARSHIP_GUIDANCE: [
      'What scholarships are available?',
      'How to apply for scholarships?',
      'What financial aid is available?',
    ],
    UNIVERSITY_COMPARISON: [
      'Which university is cheaper?',
      'Compare university costs',
      'Which option is more affordable?',
    ],
    FINANCIAL_RISK: [
      'What are the financial risks?',
      'What if I cannot pay EMI?',
      'What happens if I default?',
    ],
    TAX_BENEFITS: [
      'What tax benefits are available?',
      'Is education loan interest tax deductible?',
      'Section 80E benefits',
    ],
    LOAN_INSURANCE: [
      'Do I need loan insurance?',
      'Should I get loan insurance?',
      'Is loan insurance necessary?',
    ],
    GENERAL_FINANCIAL_SUMMARY: [
      'Give me a financial summary',
      'What is my complete financial picture?',
      'Show me the full financial picture',
    ],
    UNKNOWN: [
      'What costs am I missing?',
      'Can I afford this loan?',
      'How can I reduce my EMI?',
    ],
  };
  
  return suggestions[intent] || suggestions.UNKNOWN;
}

/**
 * Gets the display name for an intent
 */
export function getIntentDisplayName(intent: AdvisorIntent): string {
  const names: Record<AdvisorIntent, string> = {
    MISSING_COSTS: 'Missing Costs',
    EDUCATION_AFFORDABILITY: 'Education Affordability',
    EMI_EXPLANATION: 'EMI Explanation',
    EMI_REDUCTION: 'EMI Reduction',
    INTEREST_ANALYSIS: 'Interest Analysis',
    LOAN_REPAYMENT: 'Loan Repayment',
    STUDENT_CONTRIBUTION: 'Student Contribution',
    SCHOLARSHIP_GUIDANCE: 'Scholarship Guidance',
    UNIVERSITY_COMPARISON: 'University Comparison',
    FINANCIAL_RISK: 'Financial Risk',
    TAX_BENEFITS: 'Tax Benefits',
    LOAN_INSURANCE: 'Loan Insurance',
    GENERAL_FINANCIAL_SUMMARY: 'Financial Summary',
    UNKNOWN: 'General Question',
  };
  return names[intent];
}