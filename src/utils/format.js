// student answers: cloudinary can render a PDF's first page as a .jpg preview;
// files hosted elsewhere get no preview image
// (dates and "5 minutes ago" live in @/i18n so they follow the site language)
export function answerPreview(url = "") {
  if (!url.includes("res.cloudinary.com")) {
    return /\.(png|jpe?g|gif|webp)$/i.test(url) ? url : null;
  }
  return url.replace(".pdf", ".jpg");
}
