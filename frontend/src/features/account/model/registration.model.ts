export interface RegistrationStatusShape {
  register_enabled?: boolean;
  email_verification?: boolean;
}

export interface RegistrationCapabilities {
  registerEnabled: boolean;
  emailVerification: boolean;
}

export interface RegistrationFormValues {
  username: string;
  password: string;
  email?: string;
  verificationCode?: string;
}

export interface RegistrationPayload {
  username: string;
  password: string;
  email?: string;
  verification_code?: string;
}

export function toRegistrationCapabilities(
  status: RegistrationStatusShape,
): RegistrationCapabilities {
  return {
    registerEnabled: status.register_enabled === true,
    emailVerification: status.email_verification === true,
  };
}

export function buildRegistrationPayload(
  values: RegistrationFormValues,
  capabilities: RegistrationCapabilities,
): RegistrationPayload {
  const payload: RegistrationPayload = {
    username: values.username.trim(),
    password: values.password,
  };
  if (capabilities.emailVerification) {
    payload.email = values.email?.trim() ?? '';
    payload.verification_code = values.verificationCode?.trim() ?? '';
  }
  return payload;
}
