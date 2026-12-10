export interface ProviderRedirect {
  url: string;
  manifest: Record<string, unknown> | null;
}

export const redirectToProvider = ({ url, manifest }: ProviderRedirect): void => {
  if (!manifest) {
    window.location.assign(url);
    return;
  }

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = url;

  const field = document.createElement('input');
  field.type = 'hidden';
  field.name = 'manifest';
  field.value = JSON.stringify(manifest);
  form.appendChild(field);

  document.body.appendChild(form);
  form.submit();
};
