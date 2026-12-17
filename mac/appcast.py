#!/usr/bin/env python3
"""Sign the original tag artifact on a maintainer Mac. No private key in CI."""
import base64
from datetime import datetime, timezone
from email.utils import format_datetime
import hashlib
import json
from pathlib import Path
import plistlib
import subprocess
import stat
import sys
import zipfile
import tempfile
import xml.etree.ElementTree as ET

MAC = Path(__file__).resolve().parent
PAGE = 'https://github.com/wangliguo123321/agent-discovery/releases'
BUNDLE = 'app.agent-discovery.daily'
ACCOUNT = BUNDLE + '.sparkle'
NAMESPACE = 'http://www.andymatuschak.org/xml-namespaces/sparkle'
ZIP = 'Yiji-macOS.zip'


def check(condition, message):
    if not condition:
        raise SystemExit(message)


def capture(*args):
    return subprocess.check_output(args, text=True).strip()


def write_feed(directory, sdk, info, page, signing):
    archive = directory / ZIP
    output = directory / 'appcast.xml'
    check(not output.exists() and not output.is_symlink(), 'appcast.xml already exists')
    tool = sdk / 'bin/sign_update'
    signature = capture(tool, *signing, '-p', archive)
    check(len(base64.b64decode(signature, validate=True)) == 64, 'Invalid signature')
    subprocess.run([tool, *signing, '--verify', archive, signature], check=True)
    version = info['CFBundleShortVersionString']
    feed = ET.Element('rss', {'version': '2.0', 'xmlns:sparkle': NAMESPACE})
    channel = ET.SubElement(feed, 'channel')
    ET.SubElement(channel, 'title').text = '一技之长'
    ET.SubElement(channel, 'sparkle:bundleIdentifier').text = info['CFBundleIdentifier']
    item = ET.SubElement(channel, 'item')
    ET.SubElement(item, 'title').text = '一技之长 v' + version
    ET.SubElement(item, 'pubDate').text = format_datetime(datetime.now(timezone.utc), usegmt=True)
    ET.SubElement(item, 'sparkle:version').text = info['CFBundleVersion']
    ET.SubElement(item, 'sparkle:shortVersionString').text = version
    ET.SubElement(item, 'sparkle:minimumSystemVersion').text = info['LSMinimumSystemVersion']
    ET.SubElement(item, 'enclosure', {
        'url': f'{page}/download/v{version}/{ZIP}', 'type': 'application/octet-stream',
        'length': str(archive.stat().st_size), 'sparkle:edSignature': signature,
    })
    with tempfile.TemporaryDirectory(dir=directory) as work:
        xml = Path(work) / output.name
        ET.ElementTree(feed).write(xml, encoding='utf-8', xml_declaration=True)
        subprocess.run([tool, *signing, xml], check=True)
        subprocess.run([tool, *signing, '--verify', xml], check=True)
        xml.rename(output)
    print('Signed', output, 'for', version)


def validate_archive(archive):
    # ditto stores UTF-8 without always declaring the ZIP UTF-8 flag.
    with zipfile.ZipFile(archive) as z:
        for entry in z.infolist():
            name = entry.filename
            if not entry.flag_bits & 0x800:
                name = name.encode('cp437').decode('utf-8')
            check(name.startswith('一技之长.app/') and '..' not in name.split('/'), 'Unexpected ZIP path')
            if stat.S_ISLNK(entry.external_attr >> 16):
                dest = z.read(entry).decode('utf-8')
                check(not dest.startswith('/') and '..' not in dest.split('/'), 'Unsafe ZIP symlink')


def release(directory):
    version = json.loads((MAC.parent / 'package.json').read_text())['version']
    archive = directory / ZIP
    check(not archive.is_symlink() and archive.is_file(), 'Expected a regular archive')
    validate_archive(archive)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    check((directory / (ZIP + '.sha256')).read_text().strip() == digest + '  ' + ZIP, 'ZIP mismatch')
    with tempfile.TemporaryDirectory() as scratch:
        sdk = Path(scratch) / 'sdk'
        sdk.mkdir()
        subprocess.run([MAC / 'sparkle.sh', sdk], check=True)
        payload = Path(scratch) / 'payload'
        payload.mkdir()
        app = payload / '一技之长.app'
        subprocess.run(['ditto', '-x', '-k', archive, payload], check=True)
        subprocess.run(['codesign', '--verify', '--deep', '--strict', app], check=True)
        info = plistlib.loads((app / 'Contents/Info.plist').read_bytes())
        public = (MAC / 'SparklePublicKey.txt').read_text().strip()
        check(public == capture(sdk / 'bin/generate_keys', '--account', ACCOUNT, '-p'), 'Wrong signing key')
        major, minor, patch = map(int, version.split('.'))
        expected = {'CFBundleIdentifier': BUNDLE, 'CFBundleShortVersionString': version,
                    'CFBundleVersion': str(major * 1000000 + minor * 1000 + patch),
                    'SUPublicEDKey': public, 'SUFeedURL': PAGE + '/latest/download/appcast.xml',
                    'SURequireSignedFeed': True, 'SURequireFeedBundleIdentifier': True,
                    'SUVerifyUpdateBeforeExtraction': True, 'SUAllowsPackageUpdates': False,
                    'SUAllowsAutomaticUpdates': False, 'SUAutomaticallyUpdate': False,
                    'SUEnableAutomaticChecks': False, 'SUSignedFeedFailureExpirationInterval': 0,
                    'SUAllowsKeyRotationBeforeExtraction': False}
        check(all(info.get(k) == v for k, v in expected.items()), 'Unexpected version or Sparkle settings')
        check(hashlib.sha256(archive.read_bytes()).hexdigest() == digest, 'Archive changed after verification')
        write_feed(directory, sdk, info, PAGE, ['--account', ACCOUNT])


if __name__ == '__main__':
    check(len(sys.argv) == 2, 'usage: python3 mac/appcast.py <verified tag artifact directory>')
    release(Path(sys.argv[1]).resolve())
