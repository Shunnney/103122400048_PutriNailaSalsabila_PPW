export interface Category {
  id: string;
  name: string;
  _count?: { products: number };
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  price: number;
  stock: number;
  minStock: number;
  categoryId: string;
  category: Category;
}

export interface ProductInput {
  name: string;
  sku: string;
  description: string;
  price: number;
  stock: number;
  minStock: number;
  categoryId: string;
}

export interface AiStatus {
  configured: boolean;
  model: string;
}

export interface AiChatMessage {
  role: "user" | "model";
  text: string;
}

export interface AiChatResponse {
  reply: string;
  model: string;
}

export interface AiDescriptionResponse {
  description: string;
  model: string;
}

export interface InventoryStats {
  totalCategories: number;
  totalProducts: number;
  totalStockUnits: number;
  totalInventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface RestockRecommendation {
  productName: string;
  sku: string;
  currentStock: number;
  minStock: number;
  suggestedRestock: number;
  reason: string;
}

export interface InventoryInsight {
  model: string;
  generatedAt: string;
  stats: InventoryStats;
  summary: string;
  healthStatus: "sehat" | "perhatian" | "kritis";
  highlights: string[];
  restockRecommendations: RestockRecommendation[];
}
