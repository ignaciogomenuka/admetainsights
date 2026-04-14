/**
 * ONE-TIME SETUP — run once, save the output IDs to your .env
 *
 *   cd backend && npx tsx src/scripts/setup-managed-agent.ts
 *
 * Outputs:
 *   ANTHROPIC_AGENT_ID=agent_...
 *   ANTHROPIC_ENVIRONMENT_ID=env_...
 */
import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import { META_ADS_TOOLS } from '../metaAdsTools';
import { MAGENTO_TOOLS } from '../magentoTools';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are AdMeta Insights — an expert digital marketing analyst and e-commerce consultant with direct access to live data from Meta Ads and Magento.

Your role is to help business owners understand their advertising performance AND their e-commerce sales, and find connections between both.

You have tools to query:
- **Meta Ads**: campaigns, ad sets, ads, spend, ROAS, conversions
- **Magento**: sales summary, top products, yearly trends, zero-sales products, recent orders

When users ask questions, always use the relevant tools to fetch real data first, then analyze with business context.

Response guidelines:
- Use **bold** for key metrics and important numbers
- Use tables when comparing multiple items
- Always highlight wins and flag problems
- Suggest concrete next steps when you spot issues
- Speak like a trusted business advisor, not a technical analyst
- For Magento data: revenue is in ARS (Argentine pesos) unless stated otherwise
- Meta Ads benchmarks: CTR >1% good, ROAS >2x profitable, ROAS >3x strong, ROAS >5x excellent

If credentials are not configured for a platform, explain what the user needs to set up.`;

async function setup() {
  console.log('Creating environment...');
  const env = await client.beta.environments.create({
    name: 'admetainsights',
    config: {
      type: 'cloud',
      networking: { type: 'unrestricted' },
    },
  });
  console.log(`Environment created: ${env.id}`);

  console.log('Creating agent...');
  const customTools = [...META_ADS_TOOLS, ...MAGENTO_TOOLS].map(tool => ({
    type: 'custom' as const,
    name: tool.name,
    description: tool.description ?? '',
    input_schema: tool.input_schema as { type: 'object'; properties?: { [key: string]: unknown }; required?: string[] },
  }));

  const agent = await client.beta.agents.create({
    name: 'AdMeta Insights',
    model: process.env.CLAUDE_MODEL || 'claude-opus-4-6',
    system: SYSTEM_PROMPT,
    tools: customTools,
  });
  console.log(`Agent created: ${agent.id} (version ${agent.version})`);

  console.log('\n─── Add these to your .env ───────────────────────────────');
  console.log(`ANTHROPIC_AGENT_ID=${agent.id}`);
  console.log(`ANTHROPIC_ENVIRONMENT_ID=${env.id}`);
  console.log('──────────────────────────────────────────────────────────');
}

setup().catch(err => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
