export type ApiResponse<Data> = {
  status: number;
  code: string;
  message: string;
  data: Data;
};
