import type {
  AiChatMessage,
  AiChatResponse,
  AiDescriptionResponse,
  AiStatus,
  Category,
  InventoryInsight,
  Product,
  ProductInput,
  RestockRecommendation,
} from "./types";

interface StoredUser {
  id: string;
  email: string;
  password: string;
}

interface StoredCategory {
  id: string;
  name: string;
}

interface StoredProduct {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  price: number;
  stock: number;
  minStock: number;
  categoryId: string;
  createdAt: string;
}

interface LocalDb {
  users: StoredUser[];
  categories: StoredCategory[];
  products: StoredProduct[];
}

const STORAGE_KEY = "inventaris_standalone_db_v1";

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function uid(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialDb(): LocalDb {
  const catMinuman = "cat-minuman";
  const catMakanan = "cat-makanan";
  const catAtk = "cat-atk";
  const now = Date.now();

  return {
    users: [
      {
        id: "user-demo-1",
        email: "budi@example.com",
        password: "rahasia123",
      },
    ],
    categories: [
      { id: catMinuman, name: "Minuman" },
      { id: catMakanan, name: "Makanan Ringan" },
      { id: catAtk, name: "Alat Tulis" },
    ],
    products: [
      {
        id: "prod-1",
        name: "Kopi Arabika Gayo 250g",
        sku: "KOP-001",
        description:
          "Biji kopi arabika pilihan dari dataran tinggi Gayo dengan aroma floral dan tingkat sangrai medium.",
        price: 75000,
        stock: 18,
        minStock: 5,
        categoryId: catMinuman,
        createdAt: new Date(now - 5000).toISOString(),
      },
      {
        id: "prod-2",
        name: "Teh Hijau Botol 500ml",
        sku: "TEH-002",
        description:
          "Minuman teh hijau siap saji yang menyegarkan dengan rasa alami dan rendah gula.",
        price: 7500,
        stock: 3,
        minStock: 10,
        categoryId: catMinuman,
        createdAt: new Date(now - 4000).toISOString(),
      },
      {
        id: "prod-3",
        name: "Keripik Singkong Balado 150g",
        sku: "SNK-003",
        description:
          "Keripik singkong renyah dengan bumbu balado pedas manis cocok untuk camilan harian.",
        price: 15000,
        stock: 0,
        minStock: 8,
        categoryId: catMakanan,
        createdAt: new Date(now - 3000).toISOString(),
      },
      {
        id: "prod-4",
        name: "Biskuit Cokelat Oat 200g",
        sku: "SNK-004",
        description:
          "Biskuit gandum panggang dengan potongan cokelat hitam yang renyah dan mengenyangkan.",
        price: 22000,
        stock: 25,
        minStock: 6,
        categoryId: catMakanan,
        createdAt: new Date(now - 2000).toISOString(),
      },
      {
        id: "prod-5",
        name: "Buku Catatan A5 Grid",
        sku: "ATK-005",
        description:
          "Buku catatan ukuran A5 isi 100 lembar kertas 80gsm dengan pola grid rapi.",
        price: 28000,
        stock: 4,
        minStock: 5,
        categoryId: catAtk,
        createdAt: new Date(now - 1000).toISOString(),
      },
    ],
  };
}

function loadDb(): LocalDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDb;
      if (
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.products)
      ) {
        return parsed;
      }
    }
  } catch {
    // Abaikan data rusak dan reset ke data awal
  }
  const initial = createInitialDb();
  saveDb(initial);
  return initial;
}

function saveDb(db: LocalDb) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hydrateProducts(db: LocalDb): Product[] {
  const catMap = new Map(db.categories.map((c) => [c.id, c]));
  return [...db.products]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      description: p.description,
      price: p.price,
      stock: p.stock,
      minStock: p.minStock,
      categoryId: p.categoryId,
      category: catMap.get(p.categoryId) ?? { id: p.categoryId, name: "Lainnya" },
    }));
}

function buildCategoriesWithCount(db: LocalDb): Category[] {
  const counts = new Map<string, number>();
  for (const p of db.products) {
    counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
  }
  return [...db.categories]
    .sort((a, b) => a.name.localeCompare(b.name, "id"))
    .map((c) => ({
      id: c.id,
      name: c.name,
      _count: { products: counts.get(c.id) ?? 0 },
    }));
}

export const localApi = {
  async register(email: string, password: string) {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Format email tidak valid");
    }
    if (password.length < 8) {
      throw new Error("Password minimal 8 karakter");
    }
    const db = loadDb();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error("Email sudah terdaftar");
    }
    const user: StoredUser = {
      id: uid("user"),
      email: cleanEmail,
      password,
    };
    db.users.push(user);
    saveDb(db);
    return {
      accessToken: `demo-token-${user.id}`,
      user: { id: user.id, email: user.email },
    };
  },

  async login(email: string, password: string) {
    const cleanEmail = email.trim().toLowerCase();
    const db = loadDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password === password,
    );
    if (!user) {
      throw new Error("Email atau password salah");
    }
    return {
      accessToken: `demo-token-${user.id}`,
      user: { id: user.id, email: user.email },
    };
  },

  async getCategories(): Promise<Category[]> {
    return buildCategoriesWithCount(loadDb());
  },

  async createCategory(name: string): Promise<Category> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Nama kategori tidak boleh kosong");
    const db = loadDb();
    if (
      db.categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      throw new Error("Kategori dengan nama tersebut sudah ada");
    }
    const created: StoredCategory = { id: uid("cat"), name: trimmed };
    db.categories.push(created);
    saveDb(db);
    return { ...created, _count: { products: 0 } };
  },

  async deleteCategory(id: string): Promise<void> {
    const db = loadDb();
    const inUse = db.products.some((p) => p.categoryId === id);
    if (inUse) {
      throw new Error(
        "Kategori tidak bisa dihapus karena masih digunakan oleh produk",
      );
    }
    db.categories = db.categories.filter((c) => c.id !== id);
    saveDb(db);
  },

  async getProducts(f: {
    search?: string;
    categoryId?: string;
    lowStock?: boolean;
  }): Promise<Product[]> {
    const all = hydrateProducts(loadDb());
    const q = f.search?.trim().toLowerCase() ?? "";
    return all.filter((p) => {
      if (f.categoryId && p.categoryId !== f.categoryId) return false;
      if (f.lowStock && p.stock > p.minStock) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  },

  async createProduct(data: ProductInput): Promise<Product> {
    const db = loadDb();
    const sku = data.sku.trim();
    if (!db.categories.some((c) => c.id === data.categoryId)) {
      throw new Error("Kategori tidak valid");
    }
    if (db.products.some((p) => p.sku.toLowerCase() === sku.toLowerCase())) {
      throw new Error(`SKU "${sku}" sudah digunakan`);
    }
    const created: StoredProduct = {
      id: uid("prod"),
      name: data.name.trim(),
      sku,
      description: data.description.trim() || null,
      price: Number(data.price) || 0,
      stock: Number(data.stock) || 0,
      minStock: Number(data.minStock) || 0,
      categoryId: data.categoryId,
      createdAt: new Date().toISOString(),
    };
    db.products.push(created);
    saveDb(db);
    return hydrateProducts(db).find((p) => p.id === created.id)!;
  },

  async updateProduct(id: string, data: ProductInput): Promise<Product> {
    const db = loadDb();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Produk tidak ditemukan");

    const sku = data.sku.trim();
    if (
      db.products.some(
        (p) => p.id !== id && p.sku.toLowerCase() === sku.toLowerCase(),
      )
    ) {
      throw new Error(`SKU "${sku}" sudah digunakan`);
    }

    db.products[idx] = {
      ...db.products[idx],
      name: data.name.trim(),
      sku,
      description: data.description.trim() || null,
      price: Number(data.price) || 0,
      stock: Number(data.stock) || 0,
      minStock: Number(data.minStock) || 0,
      categoryId: data.categoryId,
    };
    saveDb(db);
    return hydrateProducts(db).find((p) => p.id === id)!;
  },

  async deleteProduct(id: string): Promise<void> {
    const db = loadDb();
    db.products = db.products.filter((p) => p.id !== id);
    saveDb(db);
  },

  async getAiStatus(): Promise<AiStatus> {
    return {
      configured: true,
      model: "gemini-2.5-flash (mode demo lokal)",
    };
  },

  async generateProductDescription(payload: {
    name: string;
    sku?: string;
    categoryName?: string;
    price?: number;
    existingDescription?: string;
  }): Promise<AiDescriptionResponse> {
    await sleep(350);
    const catPart = payload.categoryName
      ? ` dalam kategori ${payload.categoryName}`
      : "";
    const pricePart =
      payload.price && payload.price > 0
        ? ` Ditawarkan dengan harga terjangkau ${rupiah.format(payload.price)}, cocok untuk kebutuhan harian maupun stok toko.`
        : " Dirancang untuk memenuhi kebutuhan harian dengan kualitas terjaga dan siap tersedia untuk pelanggan.";
    const notePart = payload.existingDescription
      ? ` ${payload.existingDescription.trim()}`
      : "";

    return {
      description: `${payload.name} merupakan produk berkualitas${catPart} yang praktis dan diminati pelanggan.${pricePart}${notePart}`.trim(),
      model: "gemini-2.5-flash (mode demo lokal)",
    };
  },

  async getAiInsights(): Promise<InventoryInsight> {
    await sleep(400);
    const db = loadDb();
    const products = hydrateProducts(db);
    const categories = buildCategoriesWithCount(db);

    const totalStockUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const totalInventoryValue = products.reduce(
      (sum, p) => sum + p.price * p.stock,
      0,
    );
    const lowStockProducts = products.filter((p) => p.stock <= p.minStock);
    const outOfStockProducts = products.filter((p) => p.stock === 0);

    const healthStatus: "sehat" | "perhatian" | "kritis" =
      outOfStockProducts.length > 0
        ? "kritis"
        : lowStockProducts.length > 0
          ? "perhatian"
          : "sehat";

    const topCategory = [...categories].sort(
      (a, b) => (b._count?.products ?? 0) - (a._count?.products ?? 0),
    )[0];

    const summary =
      products.length === 0
        ? "Belum ada produk tercatat. Tambahkan kategori dan produk terlebih dahulu untuk melihat analisis stok."
        : outOfStockProducts.length > 0
          ? `Terdapat ${outOfStockProducts.length} produk yang kehabisan stok dan ${lowStockProducts.length} produk di bawah batas minimal dari total ${products.length} produk. Prioritaskan restock segera agar penjualan tidak terganggu.`
          : lowStockProducts.length > 0
            ? `Sebagian besar inventaris dalam kondisi baik, namun ada ${lowStockProducts.length} produk yang stoknya menipis dan perlu dijadwalkan restock dalam waktu dekat.`
            : `Seluruh ${products.length} produk berada di atas batas stok minimal dengan total nilai inventaris ${rupiah.format(totalInventoryValue)}.`;

    const highlights: string[] = [
      `Total nilai inventaris saat ini mencapai ${rupiah.format(totalInventoryValue)} (${totalStockUnits} unit).`,
    ];
    if (topCategory) {
      highlights.push(
        `Kategori dengan jumlah produk terbanyak adalah "${topCategory.name}" (${topCategory._count?.products ?? 0} produk).`,
      );
    }
    if (outOfStockProducts.length > 0) {
      highlights.push(
        `Produk habis stok: ${outOfStockProducts.map((p) => p.name).join(", ")}.`,
      );
    } else if (lowStockProducts.length > 0) {
      highlights.push(
        `Produk stok menipis: ${lowStockProducts.map((p) => p.name).join(", ")}.`,
      );
    } else if (products.length > 0) {
      highlights.push("Tidak ada produk yang habis atau menipis saat ini.");
    }

    const restockRecommendations: RestockRecommendation[] = lowStockProducts
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 8)
      .map((p) => {
        const targetStock = Math.max(p.minStock * 2, p.minStock + 5);
        const suggestedRestock = Math.max(1, targetStock - p.stock);
        return {
          productName: p.name,
          sku: p.sku,
          currentStock: p.stock,
          minStock: p.minStock,
          suggestedRestock,
          reason:
            p.stock === 0
              ? `Stok habis (0/${p.minStock}), perlu pengisian segera.`
              : `Stok di bawah batas aman (${p.stock}/${p.minStock}).`,
        };
      });

    return {
      model: "gemini-2.5-flash (mode demo lokal)",
      generatedAt: new Date().toISOString(),
      stats: {
        totalCategories: categories.length,
        totalProducts: products.length,
        totalStockUnits,
        totalInventoryValue,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
      },
      summary,
      healthStatus,
      highlights,
      restockRecommendations,
    };
  },

  async aiChat(
    message: string,
    history: AiChatMessage[],
  ): Promise<AiChatResponse> {
    void history;
    await sleep(350);
    const db = loadDb();
    const products = hydrateProducts(db);
    const categories = buildCategoriesWithCount(db);
    const q = message.toLowerCase();

    const totalValue = products.reduce((s, p) => s + p.price * p.stock, 0);
    const totalUnits = products.reduce((s, p) => s + p.stock, 0);
    const lowStock = products.filter((p) => p.stock <= p.minStock);
    const outOfStock = products.filter((p) => p.stock === 0);

    let reply: string;

    if (q.includes("menipis") || q.includes("habis") || q.includes("restock")) {
      if (lowStock.length === 0) {
        reply =
          "Semua produk saat ini memiliki stok di atas batas minimal. Belum ada restock mendesak.";
      } else {
        const lines = lowStock
          .sort((a, b) => a.stock - b.stock)
          .map((p, i) => {
            const saran = Math.max(1, Math.max(p.minStock * 2, p.minStock + 5) - p.stock);
            const status = p.stock === 0 ? "HABIS" : "MENIPIS";
            return `${i + 1}. ${p.name} (${p.sku}) — stok ${p.stock}/${p.minStock} [${status}], saran tambah +${saran} unit`;
          });
        reply = `Berikut prioritas produk dengan stok menipis/habis (${lowStock.length} produk):\n\n${lines.join("\n")}`;
      }
    } else if (q.includes("nilai") || q.includes("total") || q.includes("aset")) {
      reply = `Ringkasan nilai inventaris saat ini:\n• Total produk: ${products.length} item (${categories.length} kategori)\n• Total unit stok: ${totalUnits} unit\n• Total nilai inventaris: ${rupiah.format(totalValue)}\n• Produk menipis/habis: ${lowStock.length} item (${outOfStock.length} habis)`;
    } else if (q.includes("kategori")) {
      if (categories.length === 0) {
        reply = "Belum ada kategori yang tercatat di inventaris.";
      } else {
        const sorted = [...categories].sort(
          (a, b) => (b._count?.products ?? 0) - (a._count?.products ?? 0),
        );
        const lines = sorted.map(
          (c, i) => `${i + 1}. ${c.name}: ${c._count?.products ?? 0} produk`,
        );
        reply = `Distribusi produk per kategori:\n\n${lines.join("\n")}\n\nKategori terbanyak adalah "${sorted[0].name}" (${sorted[0]._count?.products ?? 0} produk).`;
      }
    } else {
      const matched = products.filter(
        (p) =>
          q.includes(p.name.toLowerCase()) || q.includes(p.sku.toLowerCase()),
      );
      if (matched.length > 0) {
        reply = matched
          .map(
            (p) =>
              `• ${p.name} (${p.sku}) — Kategori: ${p.category.name}, Harga: ${rupiah.format(p.price)}, Stok: ${p.stock} (min: ${p.minStock})`,
          )
          .join("\n");
      } else {
        reply = `Saat ini tercatat ${products.length} produk di ${categories.length} kategori dengan total nilai ${rupiah.format(totalValue)}. Ada ${lowStock.length} produk yang stoknya menipis (${outOfStock.length} habis).\n\nAnda bisa menanyakan tentang produk menipis, prioritas restock, total nilai inventaris, atau distribusi kategori.`;
      }
    }

    return {
      reply,
      model: "gemini-2.5-flash (mode demo lokal)",
    };
  },
};
