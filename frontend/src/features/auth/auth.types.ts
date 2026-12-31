export interface SessionUser {
  id: string;
  name: string;
  email: string;
  demo?: boolean;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface SignUpDetails extends Credentials {
  name: string;
}

export interface StoredAccount extends SessionUser {
  passwordDigest: string;
}
