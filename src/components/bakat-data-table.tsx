import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import type {
  ColumnDef,
  SortingState,
  ColumnFiltersState,
  VisibilityState,
} from "@tanstack/react-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  ArrowUpDownIcon,
  Columns3Icon,
} from "lucide-react"

export type BakatRow = {
  id: string
  rank: number
  name: string
  score: number
  groupName: string
  level: string
  color: string
}

function getScoreBadgeColor(score: number): string {
  if (score > 80) return "bg-[rgb(255,100,100)] text-white"
  if (score > 60) return "bg-[rgb(255,225,98)] text-slate-900"
  if (score > 40) return "bg-[rgb(145,196,131)] text-slate-900"
  if (score > 20) return "bg-[rgb(187,187,187)] text-slate-900"
  return "bg-[rgb(136,136,136)] text-white"
}

function getScoreLevel(score: number): string {
  if (score > 80) return "Sangat Kuat"
  if (score > 60) return "Kuat"
  if (score > 40) return "Sedang"
  if (score > 20) return "Lemah"
  return "Sangat Lemah"
}

const columns: ColumnDef<BakatRow>[] = [
  {
    accessorKey: "rank",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8 font-medium"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        #
        <ArrowUpDownIcon className="ml-1 size-3" />
      </Button>
    ),
    cell: ({ row }) => (
      <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold bg-primary/15 text-primary border border-primary/20">
        {row.getValue("rank")}
      </span>
    ),
    size: 48,
    enableHiding: false,
  },
  {
    accessorKey: "name",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8 font-medium"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Nama Bakat
        <ArrowUpDownIcon className="ml-1 size-3" />
      </Button>
    ),
    cell: ({ row }) => (
      <span className="font-semibold text-sm text-foreground">
        {row.getValue("name")}
      </span>
    ),
    enableHiding: false,
  },
  {
    accessorKey: "score",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8 font-medium"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Skor
        <ArrowUpDownIcon className="ml-1 size-3" />
      </Button>
    ),
    cell: ({ row }) => {
      const score = row.getValue<number>("score")
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${getScoreBadgeColor(score)}`}
        >
          {score}%
        </span>
      )
    },
    size: 80,
  },
  {
    accessorKey: "groupName",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8 font-medium"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Sub-Grup
        <ArrowUpDownIcon className="ml-1 size-3" />
      </Button>
    ),
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {row.getValue("groupName")}
      </span>
    ),
  },
  {
    accessorKey: "level",
    header: "Level",
    cell: ({ row }) => {
      const score = row.original.score
      const level = getScoreLevel(score)
      return (
        <span className="text-[11px] font-medium text-muted-foreground">
          {level}
        </span>
      )
    },
    size: 100,
  },
]

interface BakatDataTableProps {
  data: BakatRow[]
  title: string
  subtitle?: string
  variant?: "kekuatan" | "kelemahan" | "all"
  pageSize?: number
}

export function BakatDataTable({
  data,
  title,
  subtitle,
  variant = "all",
  pageSize = 10,
}: BakatDataTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] =
    React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({})
  const [globalFilter, setGlobalFilter] = React.useState("")

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      globalFilter,
      pagination: { pageIndex: 0, pageSize },
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const groupNames = React.useMemo(
    () => [...new Set(data.map((d) => d.groupName))].sort(),
    [data]
  )

  const accentColor =
    variant === "kekuatan"
      ? "text-primary"
      : variant === "kelemahan"
        ? "text-amber-400"
        : "text-primary"

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className={`text-lg font-bold ${accentColor}`}>{title}</h4>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="print:hidden flex items-center gap-2">
          <Input
            placeholder="Cari bakat..."
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="h-8 w-40 text-xs bg-muted border-border"
          />
          <Select
            value={
              (table.getColumn("groupName")?.getFilterValue() as string) || "all"
            }
            onValueChange={(v) =>
              table
                .getColumn("groupName")
                ?.setFilterValue(v === "all" ? "" : v)
            }
          >
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue placeholder="Semua Grup" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">Semua Grup</SelectItem>
                {groupNames.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8">
                <Columns3Icon className="size-3" />
                <span className="hidden sm:inline ml-1">Kolom</span>
                <ChevronDownIcon className="ml-1 size-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllColumns()
                .filter((c) => typeof c.accessorFn !== "undefined" && c.getCanHide())
                .map((col) => (
                  <DropdownMenuCheckboxItem
                    key={col.id}
                    checked={col.getIsVisible()}
                    onCheckedChange={(v) => col.toggleVisibility(!!v)}
                    className="capitalize"
                  >
                    {col.id === "groupName"
                      ? "Sub-Grup"
                      : col.id === "score"
                        ? "Skor"
                        : col.id === "level"
                          ? "Level"
                          : col.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Print every row, independently of the interactive filters and pagination. */}
      <table className="hidden print:table w-full text-left text-xs">
        <thead>
          <tr>
            <th>#</th>
            <th>Nama Bakat</th>
            <th>Skor</th>
            <th>Sub-Grup</th>
            <th>Level</th>
          </tr>
        </thead>
        <tbody>
          {data.map(({ id, rank, name, score, groupName }) => (
            <tr key={id} className="border-t">
              <td>{rank}</td>
              <td>{name}</td>
              <td>
                <span className={`score-color rounded px-2 font-bold ${getScoreBadgeColor(score)}`}>
                  {score}%
                </span>
              </td>
              <td>{groupName}</td>
              <td>{getScoreLevel(score)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="print:hidden rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="bg-muted/60 hover:bg-muted/60">
                {hg.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    style={h.column.getSize() !== 150 ? { width: h.column.getSize() } : undefined}
                  >
                    {h.isPlaceholder
                      ? null
                      : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  Tidak ada data ditemukan.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {table.getPageCount() > 1 && (
        <div className="print:hidden flex items-center justify-between px-1">
          <span className="text-xs text-muted-foreground">
            {table.getFilteredRowModel().rows.length} bakat ditemukan
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="size-7"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Halaman pertama</span>
              <ChevronsLeftIcon className="size-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-7"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Halaman sebelumnya</span>
              <ChevronLeftIcon className="size-3.5" />
            </Button>
            <span className="text-xs font-medium px-2">
              {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="size-7"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Halaman berikutnya</span>
              <ChevronRightIcon className="size-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-7"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Halaman terakhir</span>
              <ChevronsRightIcon className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
