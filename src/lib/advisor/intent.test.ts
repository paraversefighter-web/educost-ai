import { describe, expect, it } from 'vitest'
import {
  classifyIntent,
  classifyIntentWithContext,
  extractConversationContext,
  inferIntentFromResponse,
  type AdvisorIntent,
  type ConversationContext,
} from './intent'

describe('classifyIntent (base classification)', () => {
  it('classifies EMI explanation questions', () => {
    const result = classifyIntent('What is my EMI?')
    expect(result.intent).toBe('EMI_EXPLANATION')
    expect(result.confidence).toBeGreaterThan(0)
  })

  it('classifies EMI reduction questions', () => {
    const result = classifyIntent('How can I reduce my EMI?')
    expect(result.intent).toBe('EMI_REDUCTION')
  })

  it('classifies university comparison questions', () => {
    const result = classifyIntent('Which university is cheaper?')
    expect(result.intent).toBe('UNIVERSITY_COMPARISON')
  })

  it('classifies interest analysis questions', () => {
    const result = classifyIntent('How much interest will I pay?')
    expect(result.intent).toBe('INTEREST_ANALYSIS')
  })

  it('classifies scholarship guidance questions', () => {
    const result = classifyIntent('What scholarships are available?')
    expect(result.intent).toBe('SCHOLARSHIP_GUIDANCE')
  })

  it('returns UNKNOWN for ambiguous short questions', () => {
    const result = classifyIntent('How to reduce it?')
    expect(result.intent).toBe('UNKNOWN')
    expect(result.confidence).toBeLessThan(0.5)
  })

  it('returns UNKNOWN for generic follow-ups', () => {
    const result = classifyIntent('What about it?')
    expect(result.intent).toBe('UNKNOWN')
  })
})

describe('classifyIntentWithContext (follow-up resolution)', () => {
  const createContext = (previousIntent: AdvisorIntent, previousQuestion = 'Previous question'): ConversationContext => ({
    previousIntent,
    previousQuestion,
    previousResponseIntent: previousIntent,
  })

  describe('EMI follow-ups', () => {
    it('resolves "How to reduce it?" after EMI_EXPLANATION to EMI_REDUCTION', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('How to reduce it?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
      expect(result.matchedKeywords).toContain('context:EMI_EXPLANATION')
    })

    it('resolves "How can I lower it?" after EMI_EXPLANATION to EMI_REDUCTION', () => {
      const context = createContext('EMI_EXPLANATION', 'What will my EMI be?')
      const result = classifyIntentWithContext('How can I lower it?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })

    it('resolves "Can I reduce monthly payment?" after EMI_EXPLANATION to EMI_REDUCTION', () => {
      const context = createContext('EMI_EXPLANATION', 'Explain my EMI')
      const result = classifyIntentWithContext('Can I reduce monthly payment?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })

    it('resolves "What about interest?" after EMI_EXPLANATION to INTEREST_ANALYSIS', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('What about interest?', context)
      expect(result.intent).toBe('INTEREST_ANALYSIS')
    })

    it('resolves "How to repay?" after EMI_EXPLANATION to LOAN_REPAYMENT', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('How to repay?', context)
      expect(result.intent).toBe('LOAN_REPAYMENT')
    })
  })

  describe('University comparison follow-ups', () => {
    it('resolves "Which one is cheapest?" after UNIVERSITY_COMPARISON', () => {
      const context = createContext('UNIVERSITY_COMPARISON', 'Compare my universities')
      const result = classifyIntentWithContext('Which one is cheapest?', context)
      expect(result.intent).toBe('UNIVERSITY_COMPARISON')
    })

    it('resolves "Which is better?" after UNIVERSITY_COMPARISON', () => {
      const context = createContext('UNIVERSITY_COMPARISON', 'Compare university costs')
      const result = classifyIntentWithContext('Which is better?', context)
      expect(result.intent).toBe('UNIVERSITY_COMPARISON')
    })

    it('resolves "What about affordability?" after UNIVERSITY_COMPARISON to EDUCATION_AFFORDABILITY', () => {
      const context = createContext('UNIVERSITY_COMPARISON', 'Compare my options')
      const result = classifyIntentWithContext('What about affordability?', context)
      expect(result.intent).toBe('EDUCATION_AFFORDABILITY')
    })
  })

  describe('Interest analysis follow-ups', () => {
    it('resolves "How to lower interest?" after INTEREST_ANALYSIS to EMI_REDUCTION', () => {
      const context = createContext('INTEREST_ANALYSIS', 'How much interest will I pay?')
      const result = classifyIntentWithContext('How to lower interest?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })

    it('resolves "Can I reduce it?" after INTEREST_ANALYSIS to EMI_REDUCTION', () => {
      const context = createContext('INTEREST_ANALYSIS', 'What is my total interest?')
      const result = classifyIntentWithContext('Can I reduce it?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })
  })

  describe('Education affordability follow-ups', () => {
    it('resolves "How much should I contribute?" after EDUCATION_AFFORDABILITY to STUDENT_CONTRIBUTION', () => {
      const context = createContext('EDUCATION_AFFORDABILITY', 'Can I afford this education?')
      const result = classifyIntentWithContext('How much should I contribute?', context)
      expect(result.intent).toBe('STUDENT_CONTRIBUTION')
    })

    it('resolves "What about scholarships?" after EDUCATION_AFFORDABILITY to SCHOLARSHIP_GUIDANCE', () => {
      const context = createContext('EDUCATION_AFFORDABILITY', 'Is this within my budget?')
      const result = classifyIntentWithContext('What about scholarships?', context)
      expect(result.intent).toBe('SCHOLARSHIP_GUIDANCE')
    })
  })

  describe('Financial risk follow-ups', () => {
    it('resolves "How to reduce risk?" after FINANCIAL_RISK to EMI_REDUCTION', () => {
      const context = createContext('FINANCIAL_RISK', 'What are the financial risks?')
      const result = classifyIntentWithContext('How to reduce risk?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })

    it('resolves "What about insurance?" after FINANCIAL_RISK to LOAN_INSURANCE', () => {
      const context = createContext('FINANCIAL_RISK', 'What if I cannot pay EMI?')
      const result = classifyIntentWithContext('What about insurance?', context)
      expect(result.intent).toBe('LOAN_INSURANCE')
    })
  })

  describe('Clear new questions override context', () => {
    it('ignores context when question has strong intent signals', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('What scholarships are available?', context)
      expect(result.intent).toBe('SCHOLARSHIP_GUIDANCE')
      expect(result.confidence).toBeGreaterThan(0.8)
    })

    it('ignores context for clear university comparison question', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('Which university is cheaper?', context)
      expect(result.intent).toBe('UNIVERSITY_COMPARISON')
    })

    it('ignores context for clear tax benefits question', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('What are the tax benefits?', context)
      expect(result.intent).toBe('TAX_BENEFITS')
    })
  })

  describe('No context provided', () => {
    it('falls back to base classification when context is null', () => {
      const result = classifyIntentWithContext('How to reduce it?', null)
      expect(result.intent).toBe('UNKNOWN')
    })

    it('falls back to base classification when context has no previous intent', () => {
      const context: ConversationContext = { previousIntent: null, previousQuestion: null, previousResponseIntent: null }
      const result = classifyIntentWithContext('How to reduce it?', context)
      expect(result.intent).toBe('UNKNOWN')
    })
  })

  describe('Ambiguous short questions with context', () => {
    it('resolves "How?" after EMI_EXPLANATION to EMI_REDUCTION', () => {
      const context = createContext('EMI_EXPLANATION', 'What is my EMI?')
      const result = classifyIntentWithContext('How?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })

    it('resolves "What about it?" after UNIVERSITY_COMPARISON stays on comparison', () => {
      const context = createContext('UNIVERSITY_COMPARISON', 'Compare my universities')
      const result = classifyIntentWithContext('What about it?', context)
      expect(result.intent).toBe('UNIVERSITY_COMPARISON')
    })

    it('resolves "Why?" after FINANCIAL_RISK to EMI_REDUCTION', () => {
      const context = createContext('FINANCIAL_RISK', 'What are the risks?')
      const result = classifyIntentWithContext('Why?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })
  })

  describe('GENERAL_FINANCIAL_SUMMARY context handling', () => {
    it('allows new specific question after GENERAL_FINANCIAL_SUMMARY', () => {
      const context = createContext('GENERAL_FINANCIAL_SUMMARY', 'Give me a financial summary')
      const result = classifyIntentWithContext('How to reduce EMI?', context)
      expect(result.intent).toBe('EMI_REDUCTION')
    })
  })
})

describe('extractConversationContext', () => {
  it('extracts previous intent from user messages', () => {
    const messages = [
      { role: 'user', content: 'What is my EMI?' },
      { role: 'assistant', content: 'Your EMI breakdown...' },
    ]
    const context = extractConversationContext(messages)
    expect(context.previousIntent).toBe('EMI_EXPLANATION')
    expect(context.previousQuestion).toBe('What is my EMI?')
  })

  it('extracts response intent from assistant messages', () => {
    const messages = [
      { role: 'user', content: 'What is my EMI?' },
      { role: 'assistant', content: 'Your EMI breakdown: Monthly EMI ₹19,388...' },
    ]
    const context = extractConversationContext(messages)
    expect(context.previousResponseIntent).toBe('EMI_EXPLANATION')
  })

  it('finds most recent user-assistant pair', () => {
    const messages = [
      { role: 'user', content: 'What is my EMI?' },
      { role: 'assistant', content: 'Your EMI breakdown...' },
      { role: 'user', content: 'Which university is cheaper?' },
      { role: 'assistant', content: 'University comparison...' },
    ]
    const context = extractConversationContext(messages)
    expect(context.previousIntent).toBe('UNIVERSITY_COMPARISON')
    expect(context.previousQuestion).toBe('Which university is cheaper?')
    expect(context.previousResponseIntent).toBe('UNIVERSITY_COMPARISON')
  })

  it('handles empty message array', () => {
    const context = extractConversationContext([])
    expect(context.previousIntent).toBeNull()
    expect(context.previousQuestion).toBeNull()
    expect(context.previousResponseIntent).toBeNull()
  })

  it('handles only user messages', () => {
    const messages = [
      { role: 'user', content: 'What is my EMI?' },
    ]
    const context = extractConversationContext(messages)
    expect(context.previousIntent).toBe('EMI_EXPLANATION')
    expect(context.previousResponseIntent).toBeNull()
  })

  it('handles only assistant messages', () => {
    const messages = [
      { role: 'assistant', content: 'Your EMI breakdown...' },
    ]
    const context = extractConversationContext(messages)
    expect(context.previousIntent).toBeNull()
    expect(context.previousResponseIntent).toBe('EMI_EXPLANATION')
  })
})

describe('inferIntentFromResponse', () => {
  it('detects EMI_EXPLANATION from response', () => {
    const intent = inferIntentFromResponse('Your EMI breakdown: Monthly EMI ₹19,388...')
    expect(intent).toBe('EMI_EXPLANATION')
  })

  it('detects EMI_REDUCTION from response', () => {
    const intent = inferIntentFromResponse('Strategies to reduce your EMI: 1. Negotiate Lower Interest Rate...')
    expect(intent).toBe('EMI_REDUCTION')
  })

  it('detects INTEREST_ANALYSIS from response', () => {
    const intent = inferIntentFromResponse('Interest cost analysis: Total Interest Payable ₹8,26,560...')
    expect(intent).toBe('INTEREST_ANALYSIS')
  })

  it('detects LOAN_REPAYMENT from response', () => {
    const intent = inferIntentFromResponse('Loan repayment details: Repayment Schedule...')
    expect(intent).toBe('LOAN_REPAYMENT')
  })

  it('detects UNIVERSITY_COMPARISON from response', () => {
    const intent = inferIntentFromResponse('University Comparison: Most Affordable: University A...')
    expect(intent).toBe('UNIVERSITY_COMPARISON')
  })

  it('detects EDUCATION_AFFORDABILITY from response', () => {
    const intent = inferIntentFromResponse('Education Affordability Analysis: Loan Required ₹11,00,000...')
    expect(intent).toBe('EDUCATION_AFFORDABILITY')
  })

  it('detects STUDENT_CONTRIBUTION from response', () => {
    const intent = inferIntentFromResponse('Student Contribution Analysis: Your Contribution ₹5,00,000...')
    expect(intent).toBe('STUDENT_CONTRIBUTION')
  })

  it('detects SCHOLARSHIP_GUIDANCE from response', () => {
    const intent = inferIntentFromResponse('Scholarship & Financial Aid Guidance: Types of Financial Aid...')
    expect(intent).toBe('SCHOLARSHIP_GUIDANCE')
  })

  it('detects FINANCIAL_RISK from response', () => {
    const intent = inferIntentFromResponse('Financial Risk Assessment: High Interest Rate Concern...')
    expect(intent).toBe('FINANCIAL_RISK')
  })

  it('detects TAX_BENEFITS from response', () => {
    const intent = inferIntentFromResponse('Education Loan Tax Benefits (Section 80E)...')
    expect(intent).toBe('TAX_BENEFITS')
  })

  it('detects LOAN_INSURANCE from response', () => {
    const intent = inferIntentFromResponse('Loan Insurance Consideration: Loan Amount ₹15,00,000...')
    expect(intent).toBe('LOAN_INSURANCE')
  })

  it('detects GENERAL_FINANCIAL_SUMMARY from response', () => {
    const intent = inferIntentFromResponse('Affordability: ... EMI Burden: ... Interest Burden: ...')
    expect(intent).toBe('GENERAL_FINANCIAL_SUMMARY')
  })

  it('detects MISSING_COSTS from response', () => {
    const intent = inferIntentFromResponse('Categories with ₹0 entered: Tuition — Currently ₹0...')
    expect(intent).toBe('MISSING_COSTS')
  })

  it('returns UNKNOWN for unrecognized response', () => {
    const intent = inferIntentFromResponse('Hello there!')
    expect(intent).toBe('UNKNOWN')
  })
})

describe('Context reset behavior', () => {
  it('does not carry context across separate sessions', () => {
    // First session
    const session1Context = createContext('EMI_EXPLANATION', 'What is my EMI?')
    const result1 = classifyIntentWithContext('How to reduce it?', session1Context)
    expect(result1.intent).toBe('EMI_REDUCTION')

    // Second session (new context, no previous intent)
    const session2Context: ConversationContext = { previousIntent: null, previousQuestion: null, previousResponseIntent: null }
    const result2 = classifyIntentWithContext('How to reduce it?', session2Context)
    expect(result2.intent).toBe('UNKNOWN')
  })

  const createContext = (previousIntent: AdvisorIntent, previousQuestion = 'Previous question'): ConversationContext => ({
    previousIntent,
    previousQuestion,
    previousResponseIntent: previousIntent,
  })
})