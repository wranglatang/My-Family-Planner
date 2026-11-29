"""Validate the deployment contract we ship, not only well-formed XML."""
import json
from pathlib import Path
import xml.etree.ElementTree as ET

profile = ET.parse('ca_profile.xml').getroot()
assert profile.findtext('Profile', '').strip(), 'Repository profile is required'
assert Path('LICENSE').is_file(), 'Community Applications requires an open-source license'
root = ET.parse('deploy/my-family.xml').getroot()
assert root.tag == 'Container' and root.attrib['version'] == '2'
for tag in ['Name', 'Repository', 'Project', 'Support', 'Overview', 'WebUI', 'TemplateURL', 'Icon']:
    assert root.findtext(tag, '').strip(), f'Missing {tag}'
assert root.findtext('Repository') == 'ghcr.io/wranglatang/my-family-planner:latest'
assert root.findtext('Privileged') == 'false'
assert root.findtext('WebUI') == 'http://[IP]:[PORT:3001]/'
configs = {item.attrib['Target']: item for item in root.findall('Config')}
assert configs['3001'].attrib['Type'] == 'Port'
assert configs['/data'].attrib['Type'] == 'Path'
assert configs['API_TOKEN'].attrib['Mask'] == 'true'
assert configs['SEED_DEMO'].text == 'false'
package = json.loads(Path('package.json').read_text())
lock = json.loads(Path('package-lock.json').read_text())
assert package['version'] == lock['version'] == lock['packages']['']['version']
print('Unraid template, CA profile, and version metadata are valid.')
