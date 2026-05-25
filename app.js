App({
  onLaunch: function () {
    console.log('基金管家小程序启动');
    this.loadHolds();
    this.loadFavorites();
    this.loadFundSnapshots();
    this.loadHolidayData(); // 加载节假日数据
  },

  globalData: {
    holds: [],
    favorites: [],
    fundSnapshots: [], // 基金快照数据
    holidayData: null, // 节假日数据缓存
    holidayDataDate: null, // 节假日数据日期
    lastHoldAmountUpdateDate: null // 上次更新持有金额的日期
  },

  addOrUpdateHold: function(holdData) {
    var holds = this.globalData.holds;
    var existingIndex = -1;
    
    for (var i = 0; i < holds.length; i++) {
      if (holds[i].code === holdData.code) {
        existingIndex = i;
        break;
      }
    }
    
    if (existingIndex >= 0) {
      // 更新时保留原有关键字段
      var existingHold = holds[existingIndex];
      holdData.positionCostPrice = holdData.positionCostPrice || existingHold.positionCostPrice;
      holdData.holdingShares = holdData.holdingShares || existingHold.holdingShares;
      holdData.cost = holdData.cost || existingHold.cost;
      holdData.shares = holdData.shares || existingHold.shares;
      holdData.worthDate = holdData.worthDate || existingHold.worthDate;
      holds[existingIndex] = Object.assign({}, existingHold, holdData);
      console.log('更新持仓:', holdData.code);
    } else {
      holdData.createTime = new Date().getTime();
      holdData.worthDate = new Date().toISOString().split('T')[0]; // 保存快照日期
      holds.push(holdData);
      console.log('新增持仓:', holdData.code);
    }
    
    this.saveHolds();
  },

  removeHold: function(code) {
    var holds = this.globalData.holds;
    for (var i = holds.length - 1; i >= 0; i--) {
      if (holds[i].code === code) {
        holds.splice(i, 1);
        break;
      }
    }
    this.saveHolds();
  },

  getFundRealTimeData: function(code, success, fail) {
    var that = this;
    
    console.log('请求基金实时数据:', code);
    
    that.getFundFromFundGz(code, function(fundGzData) {
      if (fundGzData) {
        console.log('fundgz API成功:', fundGzData.name, '估算涨跌幅:', fundGzData.gszzl);
        
        var result = {
          code: code,
          name: fundGzData.name || code,
          netValue: fundGzData.dwjz || 0,
          gsz: fundGzData.gsz || fundGzData.dwjz || 0,
          changePercent: fundGzData.gszzl || 0,
          updateTime: fundGzData.updateTime || '',
          jzrq: fundGzData.jzrq || '',
          dwjz: fundGzData.dwjz || 0,
          isEstimated: true
        };
        
        console.log('初始设置 changePercent:', result.changePercent);
        
        that.getFundFromMNFInfo(code, function(mnfData) {
          if (mnfData) {
            console.log('MNFInfo补充数据:', mnfData.name, 'navChgRt:', mnfData.navChgRt, 'jzrq:', mnfData.jzrq, 'gszzl:', mnfData.gszzl);
            
            var isToday = that.isToday(mnfData.jzrq);
            
            // 有今日数据，正常处理
            that.updateResultFromMnfInfo(result, mnfData, isToday);
          }
          
          console.log('最终返回 changePercent:', result.changePercent, 'isEstimated:', result.isEstimated);
          if (success) success(result);
        }, function(err) {
          console.log('MNFInfo失败，直接使用fundgz数据, changePercent:', result.changePercent);
          
          if (success) success(result);
        });
      } else {
        console.log('fundgz返回空数据，尝试MNFInfo');
        that.getFundFromMNFInfo(code, function(mnfData) {
          if (mnfData) {
            var result = that.createResultFromMnfInfo(code, mnfData);
            var isToday = that.isToday(mnfData.jzrq);
            
            that.updateResultFromMnfInfo(result, mnfData, isToday);
            
            if (success) success(result);
          } else if (fail) {
            fail(new Error('无法获取数据'));
          }
        }, fail);
      }
    }, function(err) {
      console.log('fundgz请求失败，尝试MNFInfo:', err);
      that.getFundFromMNFInfo(code, function(mnfData) {
        if (mnfData) {
          var result = that.createResultFromMnfInfo(code, mnfData);
          var isToday = that.isToday(mnfData.jzrq);
          
          that.updateResultFromMnfInfo(result, mnfData, isToday);
          
          if (success) success(result);
        } else if (fail) {
          fail(new Error('无法获取数据'));
        }
      }, fail);
    });
  },

  createResultFromMnfInfo: function(code, mnfData) {
    return {
      code: code,
      name: mnfData.name || code,
      netValue: mnfData.netValue || 0,
      gsz: mnfData.gsz || mnfData.netValue || 0,
      changePercent: 0,
      updateTime: mnfData.updateTime || '',
      jzrq: mnfData.jzrq || '',
      dwjz: mnfData.dwjz || 0,
      isEstimated: true
    };
  },

  updateResultFromMnfInfo: function(result, mnfData, isToday) {
    // 直接打印API返回的原始数据
    console.log('🟢 MNFInfo原始数据 - navChgRt(实际):', mnfData.navChgRt, 'gszzl(估算):', mnfData.gszzl, 'jzrq:', mnfData.jzrq, 'isToday:', isToday);
    
    // 优先使用估算涨跌幅（fundgz API返回的），如果MNFInfo有估算也用MNFInfo的估算
    // 只有在实际涨跌幅确实存在且有意义时才用实际
    if (isToday && mnfData.navChgRt !== undefined && mnfData.navChgRt !== null && !isNaN(mnfData.navChgRt) && mnfData.navChgRt !== 0) {
      result.changePercent = mnfData.navChgRt;
      result.isEstimated = false;
      if (mnfData.netValue && mnfData.netValue > 0) {
        result.gsz = mnfData.netValue;
        result.netValue = mnfData.netValue;
      }
      if (mnfData.jzrq) {
        result.jzrq = mnfData.jzrq;
      }
      console.log('✅ 使用实际涨跌幅:', result.name, '值:', result.changePercent + '%');
    } else if (mnfData.gszzl !== undefined && mnfData.gszzl !== null && !isNaN(mnfData.gszzl)) {
      result.changePercent = mnfData.gszzl;
      result.isEstimated = true;
      console.log('使用MNFInfo估算涨跌幅:', result.name, '值:', result.changePercent + '%');
    } else {
      console.log('保留fundgz的估算涨跌幅:', result.changePercent + '%');
    }
  },

  getFundFromFundGz: function(code, success, fail) {
    var that = this;
    var url = 'https://fundgz.1234567.com.cn/js/' + code + '.js?rt=' + Date.now();

    console.log('请求fundgz API:', url);

    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        try {
          if (res.statusCode === 200 && res.data) {
            var data = res.data;
            if (typeof data === 'string' && data.indexOf('jsonpgz(') === 0) {
              var jsonStr = data.replace('jsonpgz(', '').replace(');', '');
              var fundData = JSON.parse(jsonStr);

              var dwjz = parseFloat(fundData.dwjz);
              var gsz = parseFloat(fundData.gsz);
              var gszzl = parseFloat(fundData.gszzl);

              var result = {
                code: fundData.fundcode,
                name: fundData.name,
                netValue: dwjz,
                gsz: gsz,
                gszzl: gszzl,
                changePercent: gszzl,
                change: parseFloat((gsz * gszzl / 100).toFixed(4)),
                updateTime: fundData.gztime,
                jzrq: fundData.jzrq,
                dwjz: dwjz,
                isEstimated: true
              };

              console.log('fundgz API成功:', result.name, '估算涨跌幅:', result.changePercent);
              if (success) success(result);
            } else {
              console.log('fundgz API数据格式错误');
              if (fail) fail(new Error('数据格式错误'));
            }
          } else {
            console.log('fundgz API请求失败:', res.statusCode);
            if (fail) fail(new Error('请求失败'));
          }
        } catch (e) {
          console.error('解析fundgz API数据失败:', e);
          if (fail) fail(e);
        }
      },
      fail: function(err) {
        console.error('fundgz API请求失败:', err);
        if (fail) fail(err);
      }
    });
  },

  getIndexData: function(code, market, success, fail) {
    var that = this;
    
    if (typeof market === 'function') {
      fail = success;
      success = market;
      market = 'sh';
    }
    
    var prefix;
    // 修正市场参数映射 - 港股和美股代码需要保持大写
    if (code === 'HSI' || code === 'HSCEI' || code === 'HSTECH') {
      prefix = 'hk';
      // 保持大写，腾讯API需要
    } else if (code === 'DJI' || code === 'INX' || code === 'IXIC') {
      prefix = 'us';
      // 保持大写，腾讯API需要
    } else if (code === '000001' || code === '000688' || code === '000300' || code === '000905') {
      prefix = 'sh';
    } else if (code === '399001' || code === '399006') {
      prefix = 'sz';
    } else if (market === '0' || market === 0) {
      prefix = 'sz';
    } else if (market === '1' || market === 1) {
      prefix = 'sh';
    } else if (market === '100' || market === 100) {
      prefix = 'hk';
    } else {
      prefix = 'sh';
    }
    
    var requestCode = prefix + code;
    var url = 'https://qt.gtimg.cn/q=s_' + requestCode;
    
    console.log('=== 请求指数 API(腾讯) ===');
    console.log('原始code:', code);
    console.log('市场参数:', market);
    console.log('前缀:', prefix);
    console.log('完整code:', requestCode);
    console.log('URL:', url);
    
    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        try {
          if (res.statusCode === 200 && res.data) {
            var data = res.data.toString();
            // 正确解析: v_s_sh000001="1~上证指数~000001~3303.67~33.01~1.01~..."
            var match = data.match(/="([^"]+)"/);
            if (match && match[1]) {
              var parts = match[1].split('~');
              if (parts.length >= 6) {
                var name = parts[1];
                var value = parseFloat(parts[3]) || 0;
                var change = parseFloat(parts[4]) || 0;
                var changePercent = parseFloat(parts[5]) || 0;
                
                var result = {
                  code: code,
                  name: name,
                  value: value.toFixed(2),
                  change: change.toFixed(2),
                  changePercent: changePercent,
                  updateTime: new Date().toLocaleTimeString()
                };
                
                console.log('✅ 指数 API成功:', result.name, '点位:', result.value, '涨跌额:', result.change, '涨跌幅:', result.changePercent);
                if (success) success(result);
              } else {
                console.log('❌ 指数 API数据格式错误 - 数据字段不足');
                if (fail) fail(new Error('数据格式错误'));
              }
            } else {
              console.log('❌ 指数 API返回空数据');
              if (fail) fail(new Error('无数据'));
            }
          } else {
            console.log('❌ 指数 API请求失败');
            if (fail) fail(new Error('请求失败'));
          }
        } catch (e) {
          console.error('❌ 解析指数 API数据失败:', e);
          if (fail) fail(e);
        }
      },
      fail: function(err) {
        console.error('❌ 指数 API请求失败:', err);
        if (fail) fail(err);
      }
    });
  },

  getFundFromMNFInfo: function(code, success, fail) {
    var that = this;
    var url = 'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNFInfo?pageIndex=1&pageSize=200&plat=Android&appType=ttjj&product=EFund&Version=1&deviceid=mini&Fcodes=' + code;

    console.log('请求MNFInfo API:', url);

    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        try {
          console.log('MNFInfo API完整响应:', JSON.stringify(res.data));
          
          if (res.statusCode === 200 && res.data && res.data.Datas && res.data.Datas.length > 0) {
            var data = res.data.Datas[0];
            console.log('MNFInfo API数据项:', JSON.stringify(data));

            var result = {
              code: data.FCODE,
              name: data.SHORTNAME,
              netValue: parseFloat(data.NAV),
              gsz: data.GSZ ? parseFloat(data.GSZ) : parseFloat(data.NAV),
              changePercent: parseFloat(data.NAVCHGRT) || 0,
              navChgRt: parseFloat(data.NAVCHGRT) || 0,
              gszzl: parseFloat(data.GSZZL),
              change: 0,
              updateTime: (res.data.Expansion && res.data.Expansion.GZTIME) || '',
              jzrq: data.PDATE,
              dwjz: parseFloat(data.NAV),
              yearChange: null
            };
            
            if (data.EXPANSION) {
              console.log('EXPANSION字段:', JSON.stringify(data.EXPANSION));
              result.yearChange = parseFloat(data.EXPANSION.SY) || 
                                 parseFloat(data.EXPANSION.SY_1N) || 
                                 parseFloat(data.EXPANSION.SY1N) || null;
            }
            
            if (result.yearChange === null) {
              result.yearChange = parseFloat(data.SY) || 
                                 parseFloat(data.SY1N) || 
                                 parseFloat(data.SY_1N) || null;
            }

            console.log('MNFInfo API成功获取数据:', result.name, '涨跌幅:', result.changePercent, '实际涨跌幅:', result.navChgRt, '近一年涨跌幅:', result.yearChange);

            if (success) success(result);
          } else {
            console.log('MNFInfo API无数据');
            if (fail) fail(new Error('MNFInfo无数据'));
          }
        } catch (e) {
          console.error('解析MNFInfo API数据失败:', e);
          if (fail) fail(e);
        }
      },
      fail: function(err) {
        console.error('MNFInfo API请求失败:', err);
        if (fail) fail(err);
      }
    });
  },

  getAllFundsRealTimeData: function(callback) {
    var that = this;
    var holds = that.globalData.holds || [];
    var totalCount = holds.length;

    console.log('getAllFundsRealTimeData开始，持有数量:', totalCount);
    console.log('开始时间:', new Date().toLocaleString());

    if (totalCount === 0) {
      if (callback) callback(false);
      return;
    }

    var completedCount = 0;
    var successCount = 0;
    var timeoutCount = 0;

    var checkComplete = function() {
      completedCount++;
      console.log('进度:', completedCount, '/', totalCount, '| 成功:', successCount, '| 超时:', timeoutCount);
      if (completedCount === totalCount) {
        that.saveHolds();
        console.log('全部完成，成功:', successCount, '/', totalCount, '超时:', timeoutCount);
        console.log('结束时间:', new Date().toLocaleString());
        // 获取数据完成后，自动检测并更新持有金额
        that.updateHoldAmountsWithDailyProfit();
        if (callback) callback(successCount > 0);
      }
    };

    for (var i = 0; i < holds.length; i++) {
      (function(index) {
        var hold = holds[index];
        console.log('处理基金:', hold.name, hold.code);

        that.getFundRealTimeData(hold.code, function(data) {
          console.log('获取到数据:', hold.name, data);
          
          hold.apiData = data;
          hold.netValue = data.netValue;
          hold.gsz = data.gsz;
          hold.changePercent = data.changePercent;
          hold.change = data.change;
          hold.name = data.name;
          hold.navChgRt = data.navChgRt;
          hold.isEstimated = data.isEstimated !== undefined ? data.isEstimated : true;
          hold.updateTime = data.updateTime;
          hold.jzrq = data.jzrq; // 保存净值日期

          console.log('更新后:', hold.name, 
                      '估算净值(gsz):', hold.gsz, 
                      '单位净值(netValue):', hold.netValue,
                      '涨跌幅:', hold.changePercent, 
                      '实际涨跌幅:', hold.navChgRt, 
                      '是否估算:', hold.isEstimated);

          successCount++;
          checkComplete();
        }, function() {
          console.log('获取失败:', hold.name);
          checkComplete();
        });
      })(i);
    }
  },

  getFundHistoryData: function(code, maxDays, success, fail) {
    var that = this;
    
    // 兼容旧调用方式：如果 maxDays 是函数，则认为是 success 回调
    if (typeof maxDays === 'function') {
      fail = success;
      success = maxDays;
      maxDays = 0;
    }
    
    console.log('开始获取历史数据，基金代码:', code, '最大天数:', maxDays || '全部');
    
    // 使用 fundmobapi.eastmoney.com（标准JSON）
    var pageSize = maxDays > 0 ? maxDays : 365;
    var url = 'https://fundmobapi.eastmoney.com/FundMNewApi/FundMNHisNetList?FCODE=' + code + '&pageIndex=1&pageSize=' + pageSize + '&plat=Android&appType=ttjj&product=EFund&Version=1&deviceid=mini';
    
    console.log('请求历史数据API:', url);
    
    wx.request({
      url: url,
      method: 'GET',
      timeout: 30000,
      dataType: 'json',
      success: function(res) {
        console.log('历史数据API返回:', res.statusCode, res.data);
        try {
          if (res.statusCode === 200 && res.data && res.data.Datas) {
            var datas = res.data.Datas;
            var history = [];
            
            for (var i = 0; i < datas.length; i++) {
              var item = datas[i];
              var jzzzl = parseFloat(item.JZZZL) || 0;
              var dwjz = parseFloat(item.DWJZ) || 0;
              var ljjz = parseFloat(item.LJJZ) || 0;
              var isUp = jzzzl >= 0;
              history.push({
                date: item.FSRQ || '',
                netValue: dwjz.toFixed(4),
                value: dwjz,
                totalValue: ljjz.toFixed(4),
                change: jzzzl.toFixed(2),
                changePercent: jzzzl,
                growthRate: jzzzl,
                isUp: isUp
              });
            }
            
            console.log('历史数据解析出', history.length, '条');
            if (success) success(history);
          } else {
            console.log('历史数据API返回格式错误:', res.data);
            if (fail) fail(new Error('API返回失败: ' + (res.data ? res.data.ErrMsg : '未知错误')));
          }
        } catch (e) {
          console.error('解析历史数据失败', e);
          if (fail) fail(e);
        }
      },
      fail: function(err) {
        console.error('历史数据API请求失败', err);
        if (fail) fail(err);
      },
      complete: function() {
        console.log('历史数据API请求完成');
      }
    });
  },

  searchFund: function(keyword, success, fail) {
    var that = this;
    var url = 'https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx?m=1&key=' + encodeURIComponent(keyword);
    
    console.log('搜索基金:', keyword, url);
    
    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        try {
          if (res.statusCode === 200 && res.data && res.data.Datas) {
            var results = [];
            for (var i = 0; i < res.data.Datas.length; i++) {
              var item = res.data.Datas[i];
              results.push({
                code: item.CODE || '',
                name: item.NAME || '',
                type: item.FUNDTYPE || ''
              });
            }
            console.log('搜索结果数量:', results.length);
            if (success) success(results);
          } else {
            console.log('搜索API返回格式错误');
            if (fail) fail(new Error('数据格式错误'));
          }
        } catch (e) {
          console.error('解析搜索结果失败:', e);
          if (fail) fail(e);
        }
      },
      fail: function(err) {
        console.error('搜索基金失败:', err);
        if (fail) fail(err);
      }
    });
  },

  searchFunds: function(keyword, success, fail) {
    this.searchFund(keyword, success, fail);
  },

  isToday: function(dateStr) {
    if (!dateStr) return false;
    
    var today = new Date();
    var todayStr = today.getFullYear() + '-' + 
                   String(today.getMonth() + 1).padStart(2, '0') + '-' + 
                   String(today.getDate()).padStart(2, '0');
    
    return dateStr.indexOf(todayStr) === 0;
  },

  isNewDayNoData: function() {
    var now = new Date();
    var hour = now.getHours();
    var minute = now.getMinutes();
    
    // 0:00 - 9:30 视为新的一天但还没有数据的时间段
    if (hour < 9 || (hour === 9 && minute < 30)) {
      return true;
    }
    return false;
  },

  saveHolds: function() {
    try {
      wx.setStorageSync('fundHolds', this.globalData.holds);
      console.log('持仓保存成功，共', this.globalData.holds.length, '只');
    } catch (e) {
      console.error('保存持仓失败:', e);
    }
  },

  loadHolds: function() {
    try {
      var holds = wx.getStorageSync('fundHolds');
      if (holds && Array.isArray(holds)) {
        this.globalData.holds = holds;
        console.log('加载持仓成功，共', holds.length, '只');
      } else {
        this.globalData.holds = [];
      }
    } catch (e) {
      console.error('加载持仓失败:', e);
      this.globalData.holds = [];
    }
  },

  saveFavorites: function() {
    try {
      wx.setStorageSync('fundFavorites', this.globalData.favorites);
      console.log('自选保存成功，共', this.globalData.favorites.length, '只');
    } catch (e) {
      console.error('保存自选失败:', e);
    }
  },

  loadFavorites: function() {
    try {
      var favorites = wx.getStorageSync('fundFavorites');
      if (favorites && Array.isArray(favorites)) {
        this.globalData.favorites = favorites;
        console.log('加载自选成功，共', favorites.length, '只');
      } else {
        this.globalData.favorites = [];
      }
    } catch (e) {
      console.error('加载自选失败:', e);
      this.globalData.favorites = [];
    }
  },

  addFavorite: function(code) {
    var favorites = this.globalData.favorites;
    if (favorites.indexOf(code) < 0) {
      favorites.push(code);
      this.saveFavorites();
      console.log('添加自选:', code);
    }
  },

  removeFavorite: function(code) {
    var favorites = this.globalData.favorites;
    var index = favorites.indexOf(code);
    if (index >= 0) {
      favorites.splice(index, 1);
      this.saveFavorites();
      console.log('移除自选:', code);
    }
  },

  isFavorite: function(code) {
    return this.globalData.favorites.indexOf(code) >= 0;
  },

  toggleFavorite: function(code) {
    var index = this.globalData.favorites.indexOf(code);
    if (index >= 0) {
      this.globalData.favorites.splice(index, 1);
      console.log('移除自选:', code);
      this.saveFavorites();
      return false;
    } else {
      this.globalData.favorites.push(code);
      console.log('添加自选:', code);
      this.saveFavorites();
      return true;
    }
  },

  // ==================== 基金快照功能 ====================
  
  saveFundSnapshots: function() {
    try {
      wx.setStorageSync('fundSnapshots', this.globalData.fundSnapshots);
      console.log('快照保存成功，共', this.globalData.fundSnapshots.length, '条');
    } catch (e) {
      console.error('保存快照失败:', e);
    }
  },

  loadFundSnapshots: function() {
    try {
      var snapshots = wx.getStorageSync('fundSnapshots');
      if (snapshots && Array.isArray(snapshots)) {
        this.globalData.fundSnapshots = snapshots;
        console.log('加载快照成功，共', snapshots.length, '条');
      } else {
        this.globalData.fundSnapshots = [];
      }
    } catch (e) {
      console.error('加载快照失败:', e);
      this.globalData.fundSnapshots = [];
    }
  },

  addFundSnapshot: function(snapshotData) {
    var snapshots = this.globalData.fundSnapshots;
    
    var snapshot = {
      code: snapshotData.code,
      name: snapshotData.name,
      worthDate: snapshotData.worthDate || new Date().toISOString().split('T')[0],
      worthValue: snapshotData.worthValue || snapshotData.amount, // 快照时的持有金额
      worthProfit: snapshotData.worthProfit || snapshotData.profit, // 快照时的持有收益
      nav: snapshotData.nav || snapshotData.netValue, // 快照时的净值
      estimatedNav: snapshotData.estimatedNav || snapshotData.gsz, // 估算净值
      positionCostPrice: snapshotData.positionCostPrice || snapshotData.cost, // 持仓成本价
      holdingShares: snapshotData.holdingShares || snapshotData.shares, // 持有份额
      createTime: new Date().getTime()
    };
    
    snapshots.push(snapshot);
    this.saveFundSnapshots();
    console.log('添加快照成功:', snapshot.name, snapshot.worthDate);
  },

  getFundSnapshots: function(code) {
    return this.globalData.fundSnapshots.filter(function(s) {
      return s.code === code;
    }).sort(function(a, b) {
      return new Date(b.worthDate) - new Date(a.worthDate);
    });
  },

  getLatestSnapshot: function(code) {
    var snapshots = this.getFundSnapshots(code);
    return snapshots.length > 0 ? snapshots[0] : null;
  },

  // ==================== 计算辅助函数 ====================

  // 计算持有收益：持有金额 - 成本
  calculateHoldingProfit: function(holdAmount, cost) {
    return holdAmount - cost;
  },

  // 计算持有收益率
  calculateHoldingProfitRate: function(holdAmount, cost) {
    if (cost <= 0) return 0;
    return ((holdAmount - cost) / cost) * 100;
  },

  // 计算当日收益：持有金额 × 涨跌幅 / 100
  calculateDailyProfit: function(holdAmount, changePercent) {
    return holdAmount * changePercent / 100;
  },

  // ==================== 交易日历相关功能 ====================
  
  // 加载节假日数据
  loadHolidayData: function() {
    var that = this;
    var now = new Date();
    var year = now.getFullYear();
    var todayStr = now.getFullYear() + '-' + 
                   String(now.getMonth() + 1).padStart(2, '0') + '-' + 
                   String(now.getDate()).padStart(2, '0');
    
    // 检查缓存是否有效（同一天的缓存）
    if (that.globalData.holidayData && that.globalData.holidayDataDate === todayStr) {
      console.log('使用缓存的节假日数据');
      return;
    }
    
    // 尝试从本地存储加载
    try {
      var cachedData = wx.getStorageSync('holidayData');
      var cachedDate = wx.getStorageSync('holidayDataDate');
      if (cachedData && cachedDate === todayStr) {
        that.globalData.holidayData = cachedData;
        that.globalData.holidayDataDate = cachedDate;
        console.log('从本地存储加载节假日数据成功');
        return;
      }
    } catch (e) {
      console.error('加载本地节假日数据失败:', e);
    }
    
    // 从网络获取节假日数据
    that.fetchHolidayData(year);
  },

  // 从网络获取节假日数据
  fetchHolidayData: function(year) {
    var that = this;
    var url = 'https://timor.tech/api/holiday/year/' + year;
    
    console.log('请求节假日数据:', url);
    
    wx.request({
      url: url,
      method: 'GET',
      timeout: 10000,
      success: function(res) {
        try {
          if (res.statusCode === 200 && res.data && res.data.code === 0) {
            that.globalData.holidayData = res.data;
            var today = new Date();
            that.globalData.holidayDataDate = today.getFullYear() + '-' + 
                                              String(today.getMonth() + 1).padStart(2, '0') + '-' + 
                                              String(today.getDate()).padStart(2, '0');
            
            // 保存到本地存储
            try {
              wx.setStorageSync('holidayData', that.globalData.holidayData);
              wx.setStorageSync('holidayDataDate', that.globalData.holidayDataDate);
              console.log('节假日数据保存成功');
            } catch (e) {
              console.error('保存节假日数据失败:', e);
            }
            
            console.log('获取节假日数据成功:', that.globalData.holidayData);
          } else {
            console.log('节假日API返回格式错误:', res.data);
          }
        } catch (e) {
          console.error('解析节假日数据失败:', e);
        }
      },
      fail: function(err) {
        console.error('请求节假日数据失败:', err);
      }
    });
  },

  // 判断某一天是否是交易日
  isTradingDay: function(date) {
    var that = this;
    
    if (!date) {
      date = new Date();
    }
    
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, '0');
    var day = String(date.getDate()).padStart(2, '0');
    var dateStr = year + '-' + month + '-' + day;
    var dayOfWeek = date.getDay(); // 0 = 周日, 1-6 = 周一到周六
    
    console.log('判断交易日:', dateStr, '星期' + dayOfWeek);
    
    // 如果有节假日数据，优先使用
    if (that.globalData.holidayData && that.globalData.holidayData.holiday) {
      var holidays = that.globalData.holidayData.holiday;
      
      // 检查是否是节假日
      if (holidays[dateStr]) {
        var holidayInfo = holidays[dateStr];
        if (holidayInfo.holiday) {
          // true表示放假，false表示补班
          if (holidayInfo.holiday === true) {
            console.log(dateStr, '是节假日，不交易');
            return false;
          } else {
            // 补班，需要交易
            console.log(dateStr, '是补班，交易');
            return true;
          }
        }
      }
    }
    
    // 没有节假日数据或者不是特殊日期，按常规规则判断
    // 周一到周五是交易日
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      console.log(dateStr, '是周一到周五，交易');
      return true;
    }
    
    // 周六周日不交易
    console.log(dateStr, '是周末，不交易');
    return false;
  },

  // 判断当前是否是交易时间
  isTradingTime: function() {
    var that = this;
    var now = new Date();

    // 先判断是否是交易日
    if (!that.isTradingDay(now)) {
      console.log('今天不是交易日');
      return false;
    }

    var hour = now.getHours();
    var minute = now.getMinutes();

    // 交易时间：9:30 - 15:30（9:00-9:30 集合竞价，估算估值还没出来）
    var isTradingHours = (hour > 9 || (hour === 9 && minute >= 30)) &&
                         (hour < 15 || (hour === 15 && minute <= 30));

    console.log('交易时间判断:', hour + ':' + minute, isTradingHours ? '是' : '否');
    return isTradingHours;
  },

  // ==================== 持有金额自动更新功能 ====================

  // 检测并更新持有金额（基于净值确认）
  updateHoldAmountsWithDailyProfit: function() {
    var that = this;
    var holds = that.globalData.holds || [];
    if (holds.length === 0) return;

    var today = new Date();
    var todayStr = that.formatDate(today);
    var lastUpdateDate = that.globalData.lastHoldAmountUpdateDate;

    console.log('=== 检测持有金额更新 ===');
    console.log('今天日期:', todayStr);
    console.log('上次更新日期:', lastUpdateDate);

    var hasUpdates = false;

    for (var i = 0; i < holds.length; i++) {
      var hold = holds[i];

      // 只处理金额模式的基金（shares为0或空）
      if (hold.shares && hold.shares > 0) {
        console.log('跳过份额模式基金:', hold.name);
        continue;
      }

      // 获取净值日期和涨跌幅
      var jzrq = hold.jzrq || hold.apiData && hold.apiData.jzrq || '';
      var changePercent = hold.navChgRt || hold.apiData && hold.apiData.navChgRt || 0;
      var isEstimated = hold.isEstimated !== undefined ? hold.isEstimated :
                       (hold.apiData && hold.apiData.isEstimated !== undefined ? hold.apiData.isEstimated : true);

      // 如果是估算涨跌幅，跳过（还没确认净值）
      if (isEstimated) {
        console.log(hold.name, '- 涨跌幅还是估算，跳过更新');
        continue;
      }

      // 如果净值日期就是今天，不更新！（避免重复计算当日收益）
      if (jzrq === todayStr) {
        console.log(hold.name, '- 净值日期就是今天，跳过更新（避免重复计算）');
        continue;
      }

      // 如果净值日期比上次更新日期新，需要更新
      if (jzrq && jzrq > lastUpdateDate) {
        var originalAmount = hold.amount;
        var originalProfit = hold.profit;
        var costValue = originalAmount - originalProfit;

        // 计算收益并累加到持有金额
        var dailyProfit = that.calculateDailyProfit(originalAmount, changePercent);
        var newAmount = originalAmount + dailyProfit;
        var newCost = costValue; // 成本保持不变
        var newProfit = newAmount - newCost; // 新的持有收益

        console.log(hold.name, '- 更新持有金额:');
        console.log('  净值日期:', jzrq);
        console.log('  涨跌幅:', changePercent);
        console.log('  原持有金额:', originalAmount);
        console.log('  当日收益:', dailyProfit);
        console.log('  新持有金额:', newAmount);

        // 更新数据
        hold.amount = newAmount;
        hold.profit = newProfit;
        // 更新净值日期记录
        hold.lastConfirmedJzrq = jzrq;

        hasUpdates = true;
      }
    }

    // 如果有更新，保存数据
    if (hasUpdates) {
      that.globalData.lastHoldAmountUpdateDate = todayStr;
      that.saveHolds();
      console.log('持有金额更新完成，更新日期已保存:', todayStr);
    } else {
      console.log('没有需要更新的持有金额');
    }
  },

  // 格式化日期为 YYYY-MM-DD
  formatDate: function(date) {
    if (!date) date = new Date();
    return date.getFullYear() + '-' +
           String(date.getMonth() + 1).padStart(2, '0') + '-' +
           String(date.getDate()).padStart(2, '0');
  }
});
