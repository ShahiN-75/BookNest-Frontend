// Standard pagination envelope returned by the BookNest API
export interface Paginated<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}
