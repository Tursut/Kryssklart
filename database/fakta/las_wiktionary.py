"""Extract only Swedish definitions from the public Swedish Wiktionary dump."""
import bz2
import json
import re
from lxml import etree

with bz2.open('sv.xml.bz2') as source, open('sv.jsonl', 'w', encoding='utf8') as out:
    for _, page in etree.iterparse(source, tag='{*}page', resolve_entities=False, no_network=True):
        title = page.findtext('{*}title', '')
        if page.findtext('{*}ns') == '0' and re.fullmatch('[a-zåäö]{2,10}', title):
            text = page.findtext('{*}revision/{*}text', '')
            section = re.split(r'^==\s*Svenska\s*==\s*$', text, maxsplit=1, flags=re.M)
            if len(section) == 2:
                lines = []
                for line in section[1].splitlines():
                    if re.match('^==[^=]', line): break
                    if re.match(r'^#(?![:*#])', line):
                        lines.append(line[1:].strip())
                if lines:
                    print(json.dumps([title, lines], ensure_ascii=False), file=out)
        page.clear()
        while page.getprevious() is not None:
            del page.getparent()[0]
