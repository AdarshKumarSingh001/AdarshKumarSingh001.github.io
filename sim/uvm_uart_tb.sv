// ============================================================
// Complete Runnable Coverage-Closed UVM 1.2 TB — UART TX (8N1)
// Simulate (EDA Playground / Xcelium / VCS / Questa):
//   xrun -uvm uart_tx_rtl.v uvm_uart_tb.sv +UVM_TESTNAME=uart_full_test
// ============================================================
`timescale 1ns/1ps
import uvm_pkg::*;
`include "uvm_macros.svh"

interface uart_if (input logic clk);
    logic       rst_n, send, tx, busy;
    logic [7:0] data_in;
endinterface

class uart_item extends uvm_sequence_item;
    rand logic [7:0] data;
    logic [7:0]      rx_data;
    constraint c_dist {
        data dist { [8'h00:8'h1F] := 20, [8'h20:8'h7E] := 50, [8'h7F:8'hFF] := 30 };
    }
    `uvm_object_utils(uart_item)
    function new(string name = "uart_item"); super.new(name); endfunction
endclass

class uart_random_seq extends uvm_sequence #(uart_item);
    `uvm_object_utils(uart_random_seq)
    function new(string name = "uart_random_seq"); super.new(name); endfunction
    task body();
        uart_item req = uart_item::type_id::create("req");
        start_item(req);
        assert(req.randomize());
        finish_item(req);
    endtask
endclass

class uart_vsqr extends uvm_sequencer;
    `uvm_component_utils(uart_vsqr)
    uvm_sequencer #(uart_item) tx_sqr;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
endclass

class uart_cov_collector extends uvm_subscriber #(uart_item);
    `uvm_component_utils(uart_cov_collector)
    uart_item tr;
    covergroup uart_cg;
        cp_byte: coverpoint tr.data {
            bins low_ctrl  = { [8'h00:8'h1F] };
            bins printable = { [8'h20:8'h7E] };
            bins high_ext  = { [8'h7F:8'hFE] };
            bins all_ones  = { 8'hFF };
        }
    endgroup

    function new(string name, uvm_component parent);
        super.new(name, parent);
        uart_cg = new();
    endfunction
    function void write(uart_item t); tr = t; uart_cg.sample(); endfunction
    function real get_coverage(); return uart_cg.get_coverage(); endfunction
endclass

class uart_tx_driver extends uvm_driver #(uart_item);
    `uvm_component_utils(uart_tx_driver)
    virtual uart_if vif;
    uvm_analysis_port #(uart_item) exp_ap;
    localparam int BAUD_DIV = 50_000_000 / 115_200;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        exp_ap = new("exp_ap", this);
    endfunction
    function void build_phase(uvm_phase phase);
        if (!uvm_config_db#(virtual uart_if)::get(this, "", "vif", vif))
            `uvm_fatal("DRV", "uart_if not found")
    endfunction

    task run_phase(uvm_phase phase);
        vif.send <= 0; vif.data_in <= 0;
        @(posedge vif.rst_n);
        forever begin
            seq_item_port.get_next_item(req);
            exp_ap.write(req);
            @(posedge vif.clk);
            vif.data_in <= req.data;
            vif.send    <= 1'b1;
            @(posedge vif.clk);
            while (!vif.busy) @(posedge vif.clk);
            vif.send <= 1'b0;
            repeat (BAUD_DIV * 10) @(posedge vif.clk);
            seq_item_port.item_done();
        end
    endtask
endclass

class uart_env extends uvm_env;
    `uvm_component_utils(uart_env)
    uvm_sequencer #(uart_item) tx_sqr;
    uart_vsqr          vsqr;
    uart_tx_driver     drv;
    uart_cov_collector cov_collector;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase);
        tx_sqr        = uvm_sequencer#(uart_item)::type_id::create("tx_sqr", this);
        vsqr          = uart_vsqr::type_id::create("vsqr", this);
        drv           = uart_tx_driver::type_id::create("drv", this);
        cov_collector = uart_cov_collector::type_id::create("cov_collector", this);
    endfunction
    function void connect_phase(uvm_phase phase);
        vsqr.tx_sqr = tx_sqr;
        drv.seq_item_port.connect(tx_sqr.seq_item_export);
        drv.exp_ap.connect(cov_collector.analysis_export);
    endfunction
endclass

class uart_full_test extends uvm_test;
    `uvm_component_utils(uart_full_test)
    uart_env env;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    function void build_phase(uvm_phase phase); env = uart_env::type_id::create("env", this); endfunction

    task run_phase(uvm_phase phase);
        uart_random_seq seq;
        phase.raise_objection(this);
        while (env.cov_collector.get_coverage() < 99.0) begin
            seq = uart_random_seq::type_id::create("seq");
            seq.start(env.vsqr.tx_sqr);
        end
        phase.drop_objection(this);
    endtask

    function void report_phase(uvm_phase phase);
        real cov = env.cov_collector.get_coverage();
        if (cov < 99.0)
            `uvm_fatal("COV", $sformatf("Coverage closure FAILED: %.1f%%", cov))
        else
            `uvm_info("COV", $sformatf("Coverage PASSED: %.1f%%", cov), UVM_NONE)
    endfunction
endclass

module uvm_uart_tb_top;
    logic clk = 0;
    always #10 clk = ~clk;
    uart_if uif(.clk(clk));
    initial begin uif.rst_n = 0; #45 uif.rst_n = 1; end

    uart_tx #(.CLK_FREQ(50_000_000), .BAUD(115_200)) dut (
        .clk(clk), .rst_n(uif.rst_n), .send(uif.send),
        .data_in(uif.data_in), .tx(uif.tx), .busy(uif.busy)
    );

    initial begin
        $dumpfile("uvm_uart.vcd");
        $dumpvars(0, uvm_uart_tb_top);
        uvm_config_db#(virtual uart_if)::set(null, "*", "vif", uif);
        run_test("uart_full_test");
    end
endmodule
