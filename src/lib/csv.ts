import { parse } from "csv-parse/sync"
import { stringify } from "csv-stringify/sync"

export interface ProductFormData {
  name: string
  model: string
  variant: string
  capacity: string
  edition: string
  platform: string
  purchaseDate: string
  purchasePrice: string
  shippingCost: string
  fees: string
  salePrice: string
  saleDate: string
  saleFees: string
  shippingCostSale: string
  condition: string
  region: string
  status: string
  notes: string
}

export const emptyFormData: ProductFormData = {
  name: "",
  model: "",
  variant: "",
  capacity: "",
  edition: "",
  platform: "EBAY",
  purchaseDate: new Date().toISOString().split("T")[0],
  purchasePrice: "0",
  shippingCost: "0",
  fees: "0",
  salePrice: "",
  saleDate: "",
  saleFees: "",
  shippingCostSale: "",
  condition: "GOOD",
  region: "PAL_ES",
  status: "PENDING",
  notes: "",
}

export async function importCSV(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string
        const records = parse(text, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
        })
        resolve(records)
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(new Error("Error reading file"))
    reader.readAsText(file)
  })
}

export function exportCSV(products: any[]): void {
  const csv = stringify(products, {
    header: true,
    columns: [
      "id",
      "name",
      "model",
      "variant",
      "capacity",
      "edition",
      "platform",
      "purchaseDate",
      "purchasePrice",
      "shippingCost",
      "fees",
      "totalCost",
      "salePrice",
      "saleDate",
      "saleFees",
      "shippingCostSale",
      "profit",
      "roi",
      "condition",
      "region",
      "status",
      "notes",
      "createdAt",
      "updatedAt",
    ],
  })
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = `consoleflip-operations-${new Date().toISOString().split("T")[0]}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}