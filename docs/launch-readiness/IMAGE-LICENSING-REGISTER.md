# Study Space Image & Media Licensing Register

**Status:** Incomplete pending full asset inventory.

| Asset / source | Current evidence | Risk / required action |
|---|---|---|
| Public website images | index.html hotlinks several Unsplash photo IDs: 1529390079861-591de354faf5, 1523240795612-9a054b0db644, 1503676260728-1c00da094a0b, 1523580846011-d3a5bc25702b, 1427504494785-3a9ca7044f45, 1509062522246-3755977927d7 and 1588072432836-e10032774350. The first is also the Open Graph image. | Unsplash's standard licence generally permits free commercial/non-commercial use without mandatory attribution, but exact source/creator and any identifiable people, brands or artwork still need review. Record each photo page, author, licence and retrieval date. Official licence: https://unsplash.com/license; identifiable-person/brand caveats: https://help.unsplash.com/en/articles/2646379-what-if-there-s-a-brand-or-identifiable-person-depicted-in-an-image-that-i-download |
| Website favicon.svg / favicon-192.png | Repository-owned files | Confirm original creator/ownership and retain source file |
| Student and Monitor logo/icons | Brand logo references favicon.svg; UI icons use Lucide React | Confirm Study Space owns logo; retain Lucide licence notices |
| Uploaded learner files | User-provided content | User must have rights to upload; limit sharing to authorised education context |
| Generated AI images/materials | Feature-dependent | Verify provider output rights, terms, safety and provenance; label AI-generated content where appropriate |
| Other stock imagery | Not fully inventoried | Replace any asset with unknown source/licence; record attribution if required |

## Asset register requirements

The public site currently hotlinks seven Unsplash CDN images in the page body and Open Graph metadata. This is not an Unsplash API integration, so API-specific attribution rules do not automatically apply. The standard Unsplash licence does not remove separate privacy/publicity, trademark or third-party artwork rights. The exact photographers and model-release status were not verified in this source review. The site also loads DM Sans from Google Fonts; consider self-hosting the font to reduce third-party requests.

For every image/audio/video/font, record file path and hash, source URL and creator, licence name/version and proof, attribution text, commercial/educational permissions, modification permissions, acquisition date and reviewer, alt text/decorative classification, and replacement decision.

Do not hotlink stock imagery as a substitute for a licence check. Do not assume an image is licensed because it is visible on a website.
