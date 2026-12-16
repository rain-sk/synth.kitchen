export type CodeRequestResponse = {
  success: true | false;
  message: string;
  code?: string;
  loginCodeId?: string;
};

export type VerifyCodeResponse =
  | { jwt: string }
  | { error: string };

export type VerifyCodeRequest = {
  email: string;
  code: string;
  loginCodeId?: string;
  visitorId?: string;
};
