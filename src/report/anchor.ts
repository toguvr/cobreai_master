/**
 * Texto invisível na linha de assinatura. O DocuSign procura este texto no
 * PDF para posicionar a assinatura (precisa ser igual ao SIGNATURE_ANCHOR do
 * back). Vai também no .docx, para continuar valendo se o arquivo for
 * editado no Word e exportado em PDF.
 */
export const SIGNATURE_ANCHOR = '/sig_cobreai_1/';
