---
description: "The IndieWeb's word for a platform that holds what people publish and does not let it back out in a usable form, how to tell one, and how jedee deals with the ones it uses."
date: 2026-12-15
---

**Silo** is the [IndieWeb](https://indieweb.org/silo) term for a centralized platform that holds content it did not create and does not let it out in full fidelity. Facebook, Instagram, X, Medium, Substack and Strava are silos in this sense; so, once, were GeoCities and Vine. The word is borrowed from the farm: what goes in is stored behind walls, and it comes out only where and how the structure allows.

## The test

Whether a platform is a silo is not settled by whether it has an export button. It is settled by what the export hands back, and three things decide it:

- **Addresses.** The links people made to a post still lead somewhere after it leaves the platform. An export of text with every URL dead is the text, not the publication.
- **Format.** The files read without the platform's app — plain text, HTML, images, rather than a database dump that needs a parser written for it.
- **Context.** The dates, the replies, the likes, and who made them come along. This is the part exports most often drop, because the replies were written by other people.

A platform can pass one and fail another. An export with full text and photos but no comments passes format and fails context, which is the common case.

## How silos end

The IndieWeb keeps a list of [site deaths](https://indieweb.org/site-deaths): services that shut down and took what people had published with them. GeoCities, closed by Yahoo in 2009, is the large one; Vine (2017) and Google+ (2019) are later examples. The well-behaved ones publish a data dump on the way out; the rest leave whatever the [Wayback Machine](https://web.archive.org) happened to crawl. Shutdown is the dramatic end; the quieter ones — changed terms, a paywall, an API closed to outside tools — are covered under the vocabulary on [[Personal websites]].

## Working with silos

The IndieWeb's answer is not to leave silos but to change which copy is canonical:

- **POSSE** — publish on the site first, post copies to silos, and have each copy link back. See [[The IndieWeb]].
- **Backfeed** — bring the replies and likes on those copies home. Silos do not send [[Webmentions]], so a bridge such as [Bridgy](https://brid.gy) watches the silo account and sends them on the silo's behalf. Bridgy only covers silos that have an API it can read.
- **PESOS** — the reverse order: publish on the silo and pull a copy home afterwards. Second best, but often the only route a silo leaves open.

## In jedee

jedee publishes first and treats silos as places to send copies, with three different outcomes depending on the silo.

### Flickr: backfeed works

Photos posted to Flickr link back here, and Bridgy watching the Flickr account turns likes and comments on them into webmentions, which render under the photo post. The details, including the self-mentions that are filtered out, are on [[Webmentions]].

### This Is My Jam: a dead silo rebuilt

This Is My Jam shut down in 2015 with a per-user data dump; the dump had the jams but not the page around them. The archive was rebuilt from the dump plus the Wayback Machine's crawl, so the likes and comments other people left came back too: [[Rebuilding an archive from the Wayback Machine]].

### Strava: the export fails the context test

The activities were pulled home from Strava's bulk export (PESOS, in effect): [[The activities archive]]. The kudos and comments did not come with them. The export's reactions and comments files are the ones the account *gave* other people, not the ones its activities received, and the received ones are reachable only through Strava's live API, which would mean republishing other users' names and photos. They stay on Strava.
