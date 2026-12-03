import {cookies, headers} from 'next/headers';
import {getRequestConfig} from 'next-intl/server';
import {defaultLocale, isLocale, localeCookie, localeFromAcceptLanguage} from './config';

// No locale in the URL: cookie first, then the browser's Accept-Language, then English.
export default getRequestConfig(async () => {
  const cookieLocale = (await cookies()).get(localeCookie)?.value;
  const locale = isLocale(cookieLocale)
    ? cookieLocale
    : (localeFromAcceptLanguage((await headers()).get('accept-language')) ?? defaultLocale);

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
