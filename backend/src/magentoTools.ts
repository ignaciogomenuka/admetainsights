import Anthropic from '@anthropic-ai/sdk';
import {
  fetchSalesSummary,
  fetchRecentOrders,
  fetchYearlySalesAnalysis,
  fetchZeroSalesReport,
  fetchWithSalesReport,
} from './magentoClient';

export const MAGENTO_TOOLS: Anthropic.Tool[] = [
  {
    name: 'magento_sales_summary',
    description: 'Get a sales summary for a date range: total orders, revenue, completed orders, avg ticket, top products, customer breakdown (new vs returning), and order status breakdown. Use this for general "how are sales going" questions.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD (default: 30 days ago)' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD (default: today)' },
      },
      required: []
    }
  },
  {
    name: 'magento_top_products',
    description: 'Get the catalog products that have sales in a period, ranked by revenue or quantity. Use this for "best sellers", "most sold products", "productos más vendidos" questions.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD (default: 1 year ago)' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD (default: today)' },
      },
      required: []
    }
  },
  {
    name: 'magento_yearly_analysis',
    description: 'Full yearly analysis: monthly trend, top products by qty and revenue, top categories. Use this for trend analysis, seasonal patterns, or category performance questions.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD (default: 1 year ago)' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD (default: today)' },
      },
      required: []
    }
  },
  {
    name: 'magento_zero_sales',
    description: 'Get products in the catalog that had zero sales in a period. Use this for "productos sin ventas", stock dead weight, or catalog cleanup questions.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD (default: 1 year ago)' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD (default: today)' },
      },
      required: []
    }
  },
  {
    name: 'magento_recent_orders',
    description: 'Get the most recent orders with status, revenue, customer info. Use this for "últimas órdenes", order status questions, or recent activity.',
    input_schema: {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Start date YYYY-MM-DD (default: 30 days ago)' },
        end_date: { type: 'string', description: 'End date YYYY-MM-DD (default: today)' },
      },
      required: []
    }
  },
];

export async function executeMagentoTool(name: string, input: Record<string, any>): Promise<any> {
  const { start_date, end_date } = input;

  switch (name) {
    case 'magento_sales_summary':
      return fetchSalesSummary(start_date, end_date);

    case 'magento_top_products':
      return fetchWithSalesReport(start_date, end_date);

    case 'magento_yearly_analysis':
      return fetchYearlySalesAnalysis(start_date, end_date);

    case 'magento_zero_sales':
      return fetchZeroSalesReport(start_date, end_date);

    case 'magento_recent_orders':
      return fetchRecentOrders(start_date, end_date);

    default:
      throw new Error(`Unknown Magento tool: ${name}`);
  }
}
