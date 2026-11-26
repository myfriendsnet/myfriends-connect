# MyFriends Connect

Create a modern, high-fidelity web application for the social network "MYFRIENDS".

1. HERO SECTION, BRANDING & SLOGAN:

- The hero section must display a prominent, bold typography with the official manifesto: "MYFRIENDS. Сеть без границ. Без серверов, без контроля, без рекламы." (Provide a translation toggle for this text).

- Main Hero Visual: Display multiple diverse, smiling young men and women inside perfectly circular profile image frames (avatars), interconnected by clean, smooth, flowing lines (threads) forming a beautiful web of friendship. Some avatars have 1-2 connections, while others act as "hubs" with many.

2. INTERACTIVE LIVING BACKGROUND (CRITICAL DESIGN REQUIREMENT):

- Implement an interactive, full-screen background across all pages consisting of interconnected circles and lines (a dynamic particle network/mesh graph).

- Mouse Interaction (Parallax & Magnetic effect): The background grid must react dynamically to mouse movement. As the user moves the cursor, the nearest circles and threads should gently push away, pull towards, or displace based on the mouse coordinates, creating an organic, fluid web that feels alive.

- The background should be subtle, semi-transparent, and soft, so it enhances the visual aesthetic without distracting from the main content or text readability.

3. MULTILINGUAL SUPPORT (30 LANGUAGES):

- Add a highly functional Language Selector dropdown in the navigation header.

- The system must support the top 30 most popular languages globally (including English, Spanish, Chinese, Hindi, Arabic, Russian, Portuguese, French, Japanese, German, etc.).

- For the demo version, implement full i18n switching for the primary interface elements, buttons, and the main hero manifesto.

4. PAGE STRUCTURE & NAVIGATION:

- Landing Page: Featuring the hero section, the interactive mouse-reactive background, features list, and a modern footer.

- App Download Page ("Download" link in Header): A dedicated page styled like an App Store / Google Play presentation. Include sleek mockups of the mobile app interface, feature highlights, and clear download badges for iOS (App Store), Android (Google Play / APK), and Desktop clients.

- User Dashboard: A clean 3-column social feed layout accessible via a mock "Log In" button.

5. FULL-CONTROL ADMIN PANEL:

- Create a secure, dedicated Admin Dashboard tab (accessible via an "Admin" link in the profile dropdown menu for demo purposes).

- The Admin Panel must provide comprehensive control over the site:

  * User Management: A searchable, paginated table of users with options to view profiles, edit statuses, or simulate account suspension.

  * System Analytics: Interactive mock charts showing user growth, network node activity, and server-less peer connections.

  * Site Configuration: Toggle switches for features, language management, global notifications, and content moderation rules.

6. DESIGN STYLE & DATA:

- Theme: Bright, clean, premium, and welcoming. Use modern rounded corners, elegant glassmorphism for navigation panels, and smooth lift-on-hover effects.

- Populate the platform with realistic mock data: genuine names, rich profile photos of smiling youth, realistic social media posts, and active admin logs.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0893743e-706d-4203-84ab-26d9cdea99a4).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
