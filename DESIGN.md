# Stefano Trenti / portfolio

## Brief
Introduce Stefano to recruiters and engineering teams. Make it easy to see his skills, CV, education, work samples and contact details. Keep PiFrame and Alfred together in a short update with links to their maintained sites. The eleven other projects and research entries remain visible by default. Keep the site usable offline in a static GitHub Pages checkout.

## Concept
A reflective ferrofluid surface responds to pointer direction around the portrait. A damped spring smooths changes in direction. As visitors scroll, a stream moves into the gutter, splitting at the project rows to reveal both images. Scroll position controls the reveal in both directions. The original pointer remains untouched. Keyboard navigation and reduced motion expose all images immediately. A pause control stops both effects. The Gaussian process illustration is conceptual and uses no experimental data.

## System
Light paper #f8f9fb, ink #111923, accent #204de0. Night paper #10151d, ink #f4f7ff, accent #8daaff. Start with the device preference and remember an explicit choice locally. Arial for the name and body, Consolas for technical labels. Two columns over 1180px maximum, with a single column on phones. Allow 60 to 114px between section edges and content.

    ST.                         navigation / theme
    name / role / CV            portrait and ferrofluid
    biography                   skills and languages
    PiFrame                     Alfred
    selected work / filters
    two-column illustrated gallery
    qualifications              PDF links
    email / profiles            back to top

Use the original portrait and project assets, with preview frames from the two product sites. Keep the native pointer. The GSAP ticker is bundled locally. No network services or build tools are required for viewing.
