"""Check a built or served public robots.txt on stdin, without crawling any URLs."""

import sys
from urllib.robotparser import RobotFileParser

HOME = "https://kryssklart.se/"
PATHS = ("", "?q=TEST", "app.js", "search.js", "style.css", "dmsans.woff2",
         "mark.svg", "vendor/mixpanel.js", "kryssklart.png", "sitemap.xml")
ALLOW = ("Googlebot", "bingbot", "OAI-SearchBot", "ChatGPT-User", "OtherBot")
DENY = ("GPTBot", "CCBot")


def check(text):
    rules = RobotFileParser()
    rules.parse(text.splitlines())
    if rules.site_maps() != [HOME + "sitemap.xml"]:
        raise SystemExit("Expected the public sitemap only")
    for agent in ALLOW + DENY:
        for path in PATHS:
            if rules.can_fetch(agent, HOME + path) != (agent in ALLOW):
                raise SystemExit(f"Unexpected rule for {agent} on /{path}")
    print(f"Checked {len(ALLOW) + len(DENY)} agents on {len(PATHS)} URLs")


if __name__ == "__main__":
    check(sys.stdin.buffer.read().decode("utf-8"))
