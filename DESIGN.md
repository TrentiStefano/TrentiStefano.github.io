# Stefano Trenti / portfolio

## Purpose
Recruiters can open the CV immediately, check education and skills, browse two recent products and filter eleven projects and theses by field. The initial page, animation, documents, fonts and project images work offline. Product sites, university sources, repositories and profiles are external.

## Visual system
Warm paper #f7f6f0, carbon #131413 and vermilion #ed4725. Dark mode reverses the paper and carbon roles. Manrope carries names and prose, IBM Plex Mono marks disciplines and technical labels. Font files and their licenses live together in assets/fonts. Every image is grayscale so photographs, screenshots and diagrams read as one series. Color returns on hover, and is always on for touch screens. Vermilion is reserved for the name, the active navigation link and the CV button.

## Layout
Selected work uses three tracks. Narrow and wide cards trade sides on every row, which moves the gutter left and right. The stream follows that gutter, so the grid gives the liquid its course. The filters keep the same rhythm because positions count visible cards only. Below 740px the cards form one column and the stream keeps to the left margin.

## Motion
One flat ferrofluid runs from the portrait to the footer, drawn by assets/js/fluid.js on two Canvas 2D layers from the local GSAP ticker.

- **Crown:** evenly packed spikes whose height follows a magnetic field. The strong pole faces the pointer, or drifts slowly without one.
- **Stream:** a thin thread that carries falling drops and bends between rows.
- **Arms:** liquid reaches each card, floods it with a spiked front and the photograph follows. Higher up the screen the arm thins, snaps and is drawn back.
- **Pools:** About fills and drains with the scroll. The footer fills and stays full. Spikes rise on the surface near the pointer. Text inverts at the moving edge.

An unfinished reveal completes on its own if the reader stops scrolling. Pause is in the header. Reduced motion shows every image and both dark sections without movement. Keyboard navigation skips the reveals. The thesis illustration shows sample curves rather than experimental results.

## Preview
Open index.html directly, or serve this folder as static files. GitHub Pages publishes from main.
