Bitcoin Core integration/staging tree
=====================================

https://bitcoincore.org

For an immediately usable, binary version of the Bitcoin Core software, see
https://bitcoincore.org/en/download/.

What is Bitcoin Core?
---------------------

Bitcoin Core connects to the Bitcoin peer-to-peer network to download and fully
validate blocks and transactions. It also includes a wallet and graphical user
interface, which can be optionally built.

Further information about Bitcoin Core is available in the [doc folder](/doc).

License
-------

Bitcoin Core is released under the terms of the MIT license. See [COPYING](COPYING) for more
information or see https://opensource.org/license/MIT.

Development Process
-------------------

The `master` branch is regularly built (see `doc/build-*.md` for instructions) and tested, but it is not guaranteed to be
completely stable. [Tags](https://github.com/bitcoin/bitcoin/tags) are created
regularly from release branches to indicate new official, stable release versions of Bitcoin Core.

The https://github.com/bitcoin-core/gui repository is used exclusively for the
development of the GUI. Its master branch is identical in all monotree
repositories. Release branches and tags do not exist, so please do not fork
that repository unless it is for development reasons.

The contribution workflow is described in [CONTRIBUTING.md](CONTRIBUTING.md)
and useful hints for developers can be found in [doc/developer-notes.md](doc/developer-notes.md).

Testing
-------

Testing and code review is the bottleneck for development; we get more pull
requests than we can review and test on short notice. Please be patient and help out by testing
other people's pull requests, and remember this is a security-critical project where any mistake might cost people
lots of money.

### Automated Testing

Developers are strongly encouraged to write [unit tests](src/test/README.md) for new code, and to
submit new unit tests for old code. Unit tests can be compiled and run
(assuming they weren't disabled during the generation of the build system) with: `ctest`. Further details on running
and extending unit tests can be found in [/src/test/README.md](/src/test/README.md).

There are also [regression and integration tests](/test), written
in Python.
These tests can be run (if the [test dependencies](/test) are installed) with: `build/test/functional/test_runner.py`
(assuming `build` is your build directory).

The CI (Continuous Integration) systems make sure that every pull request is tested on Windows, Linux, and macOS.
The CI must pass on all commits before merge to avoid unrelated CI failures on new pull requests.

### Manual Quality Assurance (QA) Testing

Changes should be tested by somebody other than the developer who wrote the
code. This is especially important for large or high-risk changes. It is useful
to add a test plan to the pull request description if testing the changes is
not straightforward.

Translations
------------

Changes to translations as well as new translations can be submitted to
[Bitcoin Core's Transifex page](https://explore.transifex.com/bitcoin/bitcoin/).

Translations are periodically pulled from Transifex and merged into the git repository. See the
[translation process](doc/translation_process.md) for details on how this works.

**Important**: We do not accept translation changes as GitHub pull requests because the next
pull from Transifex would automatically overwrite them again.

---

Bitcoin Core 集成/暂存树（中文翻译）
=====================================

https://bitcoincore.org

如需下载立即可用的 Bitcoin Core 二进制版本，请访问：
https://bitcoincore.org/en/download/ 。

什么是 Bitcoin Core？
---------------------

Bitcoin Core 连接到比特币点对点（P2P）网络，用于下载并完整验证区块和交易。它还包含一个钱包和图形用户界面（GUI），可在构建时选择是否编译。

有关 Bitcoin Core 的更多信息，请参阅 [doc 目录](/doc)。

许可证
-------

Bitcoin Core 基于 MIT 许可证条款发布。详情请参阅 [COPYING](COPYING) 或访问 https://opensource.org/license/MIT 。

开发流程
-------------------

`master` 分支会定期构建（构建说明请参阅 `doc/build-*.md`）并接受测试，但并不保证完全稳定。项目会定期从发布分支创建 [标签（Tags）](https://github.com/bitcoin/bitcoin/tags)，以标识 Bitcoin Core 新的官方稳定发布版本。

https://github.com/bitcoin-core/gui 仓库专门用于图形用户界面（GUI）的开发。它的 master 分支在所有单树（monotree）仓库中保持一致，但不存在发布分支和标签，因此除非出于开发目的，否则请勿 fork 该仓库。

贡献流程在 [CONTRIBUTING.md](CONTRIBUTING.md) 中有所说明，面向开发者的实用提示可在 [doc/developer-notes.md](doc/developer-notes.md) 中找到。

测试
-------

测试和代码审查是目前开发的瓶颈；我们收到的拉取请求（Pull Request）数量超过了我们能在短期内完成审查和测试的能力。请保持耐心并积极协助测试他人的拉取请求，同时请牢记这是一个对安全性要求极高的项目，任何失误都可能导致用户蒙受巨大的资金损失。

### 自动化测试

强烈建议开发者为新代码编写[单元测试](src/test/README.md)，并为旧代码补充新的单元测试。只要在生成构建系统时未禁用单元测试，就可以使用 `ctest` 编译并运行它们。关于运行和扩展单元测试的更多细节，请参阅 [/src/test/README.md](/src/test/README.md)。

此外还有使用 Python 编写的[回归和集成测试](/test)。
在安装了[测试依赖](/test)的前提下，可以使用 `build/test/functional/test_runner.py` 运行这些测试（假设 `build` 为您的构建目录）。

CI（持续集成）系统会确保每个拉取请求都在 Windows、Linux 和 macOS 上进行测试。
所有提交在合并之前都必须通过 CI 检查，以避免在新的拉取请求中引发不相关的 CI 失败。

### 手动质量保证（QA）测试

代码更改应当由编写该代码之外的其他人员进行测试。对于大型或高风险的更改，这一点尤为重要。如果测试过程不够直观，建议在拉取请求描述中附上测试计划。

翻译
------------

对现有翻译的修改以及新增翻译都可以提交至
[Bitcoin Core 的 Transifex 页面](https://explore.transifex.com/bitcoin/bitcoin/)。

翻译内容会定期从 Transifex 拉取并合并到 Git 仓库中。具体工作流程请参阅[翻译流程文档](doc/translation_process.md)。

**重要提示**：我们不接受通过 GitHub 拉取请求提交的翻译更改，因为下次从 Transifex 拉取同步时会自动覆盖这些更改。

此版仅供个人学习。

