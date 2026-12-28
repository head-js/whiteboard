# frozen_string_literal: true

# 首次安装（在 whiteboard 项目根目录执行）：
#   brew tap-new local/backstage
#   mkdir -p "$(brew --repository)/Library/Taps/local/homebrew-backstage/Sources"
#   ln -sfn "$(pwd -P)/packages/vikunja-plugin-whiteboard/brew-install-vikunja.rb" "$(brew --repository)/Library/Taps/local/homebrew-backstage/Formula/brew-install-vikunja.rb"
#   ln -sfn "$(pwd -P)/packages/vikunja-plugin-whiteboard" "$(brew --repository)/Library/Taps/local/homebrew-backstage/Sources/brew-install-vikunja"
#   brew install local/backstage/brew-install-vikunja
#   brew services start local/backstage/brew-install-vikunja
#   # 首次启动创建数据库后，按插件 README.md 添加扩展字段，并在 config.yml 中启用插件。
#   brew services restart local/backstage/brew-install-vikunja
#
# 单独更新白板插件：
#   brew postinstall local/backstage/brew-install-vikunja
#   brew services restart local/backstage/brew-install-vikunja
#
# 升级版本（更新 version 和安装包的 sha256 后执行）：
#   brew services stop local/backstage/brew-install-vikunja
#   brew upgrade local/backstage/brew-install-vikunja
#   brew services start local/backstage/brew-install-vikunja
#
# 同版本重装：
#   brew services stop local/backstage/brew-install-vikunja
#   brew reinstall local/backstage/brew-install-vikunja
#   brew services start local/backstage/brew-install-vikunja
#
# 卸载：
#   brew services stop local/backstage/brew-install-vikunja
#   brew uninstall local/backstage/brew-install-vikunja
#
# 默认访问地址：http://127.0.0.1:23456
# 配置文件：$(brew --prefix)/etc/vikunja/config.yml
# 数据目录：$(brew --prefix)/var/vikunja
# 插件目录：$(brew --prefix)/var/vikunja/plugins
#
# config.yml 中的白板插件配置：
#   plugins:
#     enabled: true
#     dir: "/opt/homebrew/var/vikunja/plugins"
#     loader: yaegi

class BrewInstallVikunja < Formula
  desc "Self-hosted to-do / task manager (API server)"
  homepage "https://vikunja.io"
  version "2.9.1"
  url "https://dl.vikunja.io/vikunja/v#{version}/vikunja-v#{version}-darwin-10.15-arm64-full.zip"
  sha256 "aa302b789287f99466001a611d7280486f5670092920c40ba8f04f4702d0be35"
  license "AGPL-3.0-or-later"
  head "https://github.com/go-vikunja/vikunja.git", branch: "main"

  depends_on arch: :arm64

  def install
    bin.install "vikunja-v#{version}-darwin-10.15-arm64" => "vikunja"
    (etc/"vikunja").install "config.yml.sample"
    (var/"vikunja").mkpath

    unless (etc/"vikunja/config.yml").exist?
      (etc/"vikunja/config.yml").write <<~EOS
        service:
          interface: "0.0.0.0:23456"
          publicurl: "http://127.0.0.1:23456"
          rootpath: "#{var}/vikunja"
        database:
          type: "sqlite"
          path: "#{var}/vikunja/vikunja.db"
        log:
          path: "#{var}/vikunja/logs"
      EOS
    end
  end

  post_install_steps do
    mkdir_p "vikunja/plugins/whiteboard", base: :var
    run "/usr/bin/rsync", args: [
      "-rc", "--delete", "--include=*.go", "--exclude=*",
      "{{HOMEBREW_PREFIX}}/Library/Taps/local/homebrew-backstage/Sources/brew-install-vikunja/",
      "{{var}}/vikunja/plugins/whiteboard/",
    ]
  end

  def caveats
    <<~EOS
      Vikunja 安装成功。
    EOS
  end

  service do
    run [opt_bin/"vikunja"]
    keep_alive true
    environment_variables VIKUNJA_SERVICE_ROOTPATH: etc/"vikunja"
  end

  test do
    assert_match "v#{version}", shell_output("#{bin}/vikunja version")
  end
end
